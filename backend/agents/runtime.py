import json

from sqlalchemy.orm import Session

from agents.broker import plan as plan_broker
from agents.guardian import plan as plan_guardian
from clock import now
from config import get_settings
from integrations.ens import resolve_name
from integrations.gemini import propose
from integrations.uniswap import assess_quote, get_swap_quote
from models import AgentRun, Entitlement, Listing, Offer, Product, Purchase
from money import format_hbar
from services.protocol import (
    ProtocolError,
    _listing,
    accept_offer,
    claim_timeout_refund,
    log,
    settle_resale,
    user_or_404,
)
from services.rules import check_refund_eligibility, remaining_value


async def run_cycle(db: Session) -> dict:
    policy = plan_guardian(db) + plan_broker(db)
    observation = _observation(policy)
    narration, model_calls = await propose(observation)
    source = "gemini" if get_settings().gemini_api_key else "policy"
    trace: list[dict] = []
    executed: set[tuple] = set()

    allowed = {_key(action['tool'], action.get('args') or {}) for action in policy}
    if model_calls:
        for call in model_calls:
            key = _key(call['name'], call.get('args') or {})
            if key not in allowed or key in executed:
                continue
            step = _execute(db, {"tool": call["name"], "args": call.get("args") or {}, "summary": "Requested by the model."})
            step["origin"] = "gemini"
            trace.append(step)
            if step["ok"]:
                executed.add(_key(call["name"], call.get("args") or {}))

    for action in policy:
        key = _key(action["tool"], action.get("args") or {})
        if key in executed:
            continue
        step = _execute(db, action)
        step["origin"] = "policy"
        trace.append(step)
        if step["ok"]:
            executed.add(key)

    if not narration:
        narration = _narrate(trace)
    run = AgentRun(created_at=now(db), source=source, narration=narration, trace=json.dumps(trace))
    db.add(run)
    db.flush()
    return {"id": run.id, "source": run.source, "narration": narration, "trace": trace, "createdAt": run.created_at}


def run_broker_listing(db: Session, listing_id: int, seller_id: str, minimum: int) -> Listing:
    listing = _listing(db, listing_id)
    if listing.seller_id != seller_id:
        raise ProtocolError("Only the seller can set the reserve.", 403)
    if listing.status != "active":
        return listing
    if now(db) > listing.expires_at:
        raise ProtocolError("This listing has expired.")
    listing.min_price_wei = str(minimum)
    steps = [
        _execute(db, action)
        for action in plan_broker(db, listing.id)
        if action["tool"] != "resolve_agent_identity"
    ]
    db.add(AgentRun(
        created_at=now(db), source="policy", narration=_narrate(steps), trace=json.dumps(steps)
    ))
    return listing


def _key(tool: str, args: dict) -> tuple:
    if tool == "request_refund":
        return (tool, args.get("purchase_id"))
    if tool in {"accept_offer", "settle_sale"}:
        return (tool, args.get("listing_id"), args.get("offer_id"))
    return (tool, json.dumps(args, sort_keys=True, default=str))


def _execute(db: Session, action: dict) -> dict:
    tool = action["tool"]
    args = action.get("args") or {}
    summary = action.get("summary", "")
    try:
        with db.begin_nested():
            detail = _dispatch(db, tool, args, summary)
        return {"tool": tool, "ok": True, "summary": detail or summary, "args": _plain(args)}
    except ProtocolError as exc:
        return {"tool": tool, "ok": False, "summary": exc.message, "args": _plain(args)}
    except Exception as exc:
        return {"tool": tool, "ok": False, "summary": str(exc), "args": _plain(args)}


def _dispatch(db: Session, tool: str, args: dict, summary: str) -> str:
    if tool == "get_purchase_status":
        purchase_id = args.get("purchase_id")
        if not purchase_id:
            return summary
        purchase = db.get(Purchase, int(purchase_id))
        if purchase is None:
            raise ProtocolError("Unknown payment.")
        return f"Payment {purchase.id} is {purchase.status}. {format_hbar(purchase.amount_wei)} HBAR."
    if tool == "check_refund_eligibility":
        purchase = db.get(Purchase, int(args["purchase_id"]))
        if purchase is None:
            raise ProtocolError("Unknown payment.")
        _eligible, reason = check_refund_eligibility(purchase.status, purchase.deadline, now(db))
        return reason
    if tool == "request_refund":
        purchase = db.get(Purchase, int(args["purchase_id"]))
        if purchase is None:
            raise ProtocolError("Unknown payment.")
        eligible, reason = check_refund_eligibility(purchase.status, purchase.deadline, now(db))
        if not eligible:
            raise ProtocolError(reason)
        claim_timeout_refund(db, purchase_id=purchase.id, actor_id="guardian")
        return f"Refunded {format_hbar(purchase.amount_wei)} HBAR."
    if tool == "get_subscription_value":
        return summary or _value_summary(db, int(args["listing_id"]))
    if tool == "find_buyers":
        return summary
    if tool == "negotiate_offer":
        offer = db.get(Offer, int(args["offer_id"]))
        if offer is None:
            raise ProtocolError("Unknown offer.")
        decision = args.get("decision", "decline")
        if decision == "decline":
            offer.note = summary or "Below the seller's minimum."
        log(
            db,
            actor_id="broker",
            kind="agent",
            action="negotiate_offer",
            summary=summary or decision,
            ref=f"listing:{offer.listing_id}",
        )
        return summary or decision
    if tool == "accept_offer":
        accept_offer(db, listing_id=int(args["listing_id"]), offer_id=int(args["offer_id"]), actor_id="broker")
        return summary or "Offer accepted."
    if tool == "resolve_agent_identity":
        resolved = resolve_name(str(args.get("name") or "broker.reclaim.eth"))
        fee = resolved["records"].get("agent.fee.bps", "")
        address = resolved["records"].get("agent.payment.address", "")
        return f"{resolved['name']} via {resolved['source']}. Fee {fee} bps. Pays {address}."
    if tool == "settle_sale":
        settle_resale(db, listing_id=int(args["listing_id"]), actor_id="broker")
        return summary or "Resale settled."
    if tool == "get_swap_quote":
        return summary or "Swap quotes are requested from checkout, not settled on Hedera."
    if tool == "verify_entitlement":
        entitlement = db.get(Entitlement, int(args["entitlement_id"]))
        if entitlement is None:
            raise ProtocolError("Unknown pass.")
        active = not entitlement.revoked and entitlement.expires_at > now(db)
        owner = user_or_404(db, entitlement.owner_id)
        return f"{'Active' if active else 'Inactive'} pass held by {owner.name}."
    raise ProtocolError(f"Unknown tool {tool}.")


def _value_summary(db: Session, listing_id: int) -> str:
    listing = db.get(Listing, listing_id)
    if listing is None:
        raise ProtocolError("Unknown listing.")
    entitlement = db.get(Entitlement, listing.entitlement_id)
    if entitlement is None:
        raise ProtocolError("Unknown pass.")
    value = remaining_value(int(entitlement.price_wei), entitlement.issued_at, entitlement.expires_at, now(db))
    return f"Remaining value {format_hbar(value)} HBAR."


def _observation(policy: list[dict]) -> str:
    lines = ["Current recovery opportunities:"]
    for action in policy:
        lines.append(f"- {action['tool']}: {action.get('summary', '')}")
    lines.append("Request tools only for actions that the notes already mark as allowed.")
    return "\n".join(lines)


def _narrate(trace: list[dict]) -> str:
    sentences = [step["summary"] for step in trace if step.get("ok") and step["tool"] in {
        "check_refund_eligibility",
        "request_refund",
        "negotiate_offer",
        "accept_offer",
        "settle_sale",
    }]
    if not sentences:
        return "Nothing was ready to recover on this pass."
    return " ".join(sentences)


def _plain(value):
    try:
        json.dumps(value)
        return value
    except TypeError:
        return {key: str(item) for key, item in value.items()}


async def quote_for_agent(amount_wei: str, slippage: float = 0.5) -> dict:
    settings = get_settings()
    payload = {
        "tokenIn": settings.uniswap_token_in,
        "tokenOut": settings.uniswap_token_out,
        "tokenInChainId": settings.uniswap_chain_id,
        "tokenOutChainId": settings.uniswap_chain_id,
        "type": "EXACT_INPUT",
        "amount": amount_wei,
        "swapper": "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
        "slippageTolerance": slippage,
    }
    quote = await get_swap_quote(payload)
    return {"quote": quote, "assessment": assess_quote(quote, slippage=slippage)}
