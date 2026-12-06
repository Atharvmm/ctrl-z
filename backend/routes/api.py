import asyncio
import json

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from agents.runtime import run_broker_listing, run_cycle
from clock import DAY, advance, label_time
from config import get_settings
from db import get_db, get_write_db
from integrations.ens import registry, resolve_name
from integrations.hedera import read_purchase
from integrations.uniswap import assess_quote, build_swap, check_approval, get_swap_quote
from models import Activity, AgentRun, Base, Entitlement, Listing, Offer, Product, Purchase, User
from money import MoneyError, exact_hbar, format_hbar, parse_hbar
from seed import seed
from services.rules import split_fee
from services.protocol import (
    ProtocolError,
    accept_offer,
    authorize_transfer,
    buy_listing,
    cancel_expired_sale,
    claim_timeout_refund,
    confirm_delivery,
    create_listing,
    create_product,
    create_purchase,
    fund_purchase,
    raise_dispute,
    release_payment,
    revoke_entitlement,
    submit_offer,
    user_or_404,
    access_for,
)
from services.views import (
    activity_view,
    clock_view,
    dashboard,
    entitlement_view,
    ledger_view,
    listing_view,
    product_view,
    purchase_view,
    user_view,
)
from models import LedgerEntry

router = APIRouter()


class PurchaseIn(BaseModel):
    user_id: str
    product_id: int


class ActorIn(BaseModel):
    user_id: str


class EvidenceIn(BaseModel):
    user_id: str
    evidence: str


class ProductIn(BaseModel):
    user_id: str
    name: str
    summary: str = ""
    price: str
    duration_days: int = 0
    delivery_days: int = 7
    transferable: bool = False
    auto_fulfill: bool = False
    kind: str = "service"


class ListingIn(BaseModel):
    user_id: str
    entitlement_id: int
    min_price: str
    days: int = 14


class OfferIn(BaseModel):
    user_id: str
    price: str
    days: int = 7


class NegotiateIn(BaseModel):
    user_id: str
    min_price: str


class BuyIn(ActorIn):
    offer_id: Optional[int] = None
    sale_price: Optional[str] = None
    broker_fee: Optional[str] = None


class AcceptIn(BaseModel):
    user_id: str
    offer_id: int


class QuoteIn(BaseModel):
    amount: str
    slippage: float = 0.5
    swapper: str = "0x0000000000000000000000000000000000000000"
    token_in: Optional[str] = None
    token_out: Optional[str] = None
    chain_id: Optional[int] = None


class ApprovalIn(BaseModel):
    wallet: str
    token: str
    amount: str
    chain_id: Optional[int] = None


class BuildIn(BaseModel):
    quote: dict
    signature: Optional[str] = None
    permit_data: Optional[dict] = None


class DraftIn(BaseModel):
    user_id: str
    prompt: str = Field(min_length=1, max_length=2000)


class AdvanceIn(BaseModel):
    days: int = 30


def _money(value: str) -> int:
    try:
        return parse_hbar(value)
    except MoneyError as exc:
        raise HTTPException(400, str(exc)) from exc


@router.get("/api/health")
def health():
    settings = get_settings()
    return {
        "ok": True,
        "chainMode": settings.chain_mode,
        "refundWallet": settings.hedera_refund_customer if settings.chain_mode == "hedera" else None,
        "hederaRpc": settings.hedera_rpc_url,
        "contracts": {
            "escrow": settings.escrow_contract_address or None,
            "token": settings.token_contract_address or None,
            "marketplace": settings.marketplace_contract_address or None,
        },
        "ensChainId": settings.ens_chain_id,
        "uniswap": bool(settings.uniswap_api_key),
        "uniswapChainId": settings.uniswap_chain_id,
        "gemini": bool(settings.gemini_api_key),
    }


@router.get("/api/users")
def users(db: Session = Depends(get_db)):
    rows = db.scalars(select(User)).all()
    return [user_view(user) for user in rows]


@router.get("/api/dashboard")
def home(user_id: str, db: Session = Depends(get_db)):
    return dashboard(db, user_or_404(db, user_id))


@router.get("/api/products")
def products(db: Session = Depends(get_db)):
    return [product_view(item) for item in db.scalars(select(Product)).all()]


@router.post("/api/products")
def add_product(body: ProductIn, db: Session = Depends(get_write_db, scope="function")):
    product = create_product(
        db,
        merchant_id=body.user_id,
        name=body.name,
        summary=body.summary,
        price_wei=_money(body.price),
        duration_days=body.duration_days,
        delivery_days=body.delivery_days,
        transferable=body.transferable,
        auto_fulfill=body.auto_fulfill,
        kind=body.kind,
    )
    return product_view(product)


@router.get("/api/purchases")
def purchases(user_id: Optional[str] = None, db: Session = Depends(get_db)):
    query = select(Purchase)
    if user_id:
        query = query.where((Purchase.customer_id == user_id) | (Purchase.merchant_id == user_id))
    return [purchase_view(db, item) for item in db.scalars(query).all()]


@router.post("/api/purchases")
def open_purchase(body: PurchaseIn, db: Session = Depends(get_write_db, scope="function")):
    return purchase_view(db, create_purchase(db, customer_id=body.user_id, product_id=body.product_id))


@router.post("/api/purchases/{purchase_id}/fund")
def fund(purchase_id: int, body: ActorIn, db: Session = Depends(get_write_db, scope="function")):
    return purchase_view(db, fund_purchase(db, purchase_id=purchase_id, actor_id=body.user_id))


@router.post("/api/purchases/{purchase_id}/confirm")
def confirm(purchase_id: int, body: EvidenceIn, db: Session = Depends(get_write_db, scope="function")):
    return purchase_view(db, confirm_delivery(db, purchase_id=purchase_id, actor_id=body.user_id, evidence=body.evidence))


@router.post("/api/purchases/{purchase_id}/dispute")
def dispute(purchase_id: int, body: ActorIn, db: Session = Depends(get_write_db, scope="function")):
    return purchase_view(db, raise_dispute(db, purchase_id=purchase_id, actor_id=body.user_id))


@router.post("/api/purchases/{purchase_id}/refund")
def refund(purchase_id: int, body: ActorIn, db: Session = Depends(get_write_db, scope="function")):
    return purchase_view(db, claim_timeout_refund(db, purchase_id=purchase_id, actor_id=body.user_id))


@router.post("/api/purchases/{purchase_id}/release")
def release(purchase_id: int, body: ActorIn, db: Session = Depends(get_write_db, scope="function")):
    return purchase_view(db, release_payment(db, purchase_id=purchase_id, actor_id=body.user_id))


@router.get("/api/chain/purchases/{purchase_id}")
def chain_purchase(purchase_id: int):
    try:
        return read_purchase(purchase_id)
    except Exception as exc:
        raise HTTPException(503, f"Hedera read failed: {exc}") from exc


@router.get("/api/entitlements")
def entitlements(user_id: Optional[str] = None, db: Session = Depends(get_db)):
    query = select(Entitlement)
    if user_id:
        query = query.where(Entitlement.owner_id == user_id)
    return [entitlement_view(db, item) for item in db.scalars(query).all()]


@router.post("/api/entitlements/{entitlement_id}/authorize")
def authorize(entitlement_id: int, body: ActorIn, db: Session = Depends(get_write_db, scope="function")):
    return entitlement_view(db, authorize_transfer(db, entitlement_id=entitlement_id, actor_id=body.user_id))


@router.post("/api/entitlements/{entitlement_id}/revoke")
def revoke(entitlement_id: int, body: ActorIn, db: Session = Depends(get_write_db, scope="function")):
    return entitlement_view(db, revoke_entitlement(db, entitlement_id=entitlement_id, actor_id=body.user_id))


@router.get("/api/listings")
def listings(db: Session = Depends(get_db)):
    rows = db.scalars(select(Listing)).all()
    return [listing_view(db, item) for item in rows]


@router.post("/api/listings")
def open_listing(body: ListingIn, db: Session = Depends(get_write_db, scope="function")):
    listing = create_listing(
        db,
        seller_id=body.user_id,
        entitlement_id=body.entitlement_id,
        min_price_wei=_money(body.min_price),
        days=body.days,
    )
    return listing_view(db, listing)


@router.post("/api/listings/{listing_id}/offers")
def offer(listing_id: int, body: OfferIn, db: Session = Depends(get_write_db, scope="function")):
    created = submit_offer(
        db, listing_id=listing_id, buyer_id=body.user_id, price_wei=_money(body.price), days=body.days
    )
    listing = db.get(Listing, listing_id)
    return listing_view(db, listing) | {"offerId": created.id}


@router.post("/api/listings/{listing_id}/accept")
def accept(listing_id: int, body: AcceptIn, db: Session = Depends(get_write_db, scope="function")):
    return listing_view(db, accept_offer(db, listing_id=listing_id, offer_id=body.offer_id, actor_id=body.user_id))


@router.post("/api/listings/{listing_id}/negotiate")
def negotiate_listing(listing_id: int, body: NegotiateIn, db: Session = Depends(get_write_db, scope="function")):
    listing = run_broker_listing(db, listing_id, body.user_id, _money(body.min_price))
    return listing_view(db, listing)


@router.post("/api/listings/{listing_id}/buy")
def buy(listing_id: int, body: BuyIn, db: Session = Depends(get_write_db, scope="function")):
    if body.sale_price is not None or body.broker_fee is not None:
        listing = db.get(Listing, listing_id)
        if not listing or listing.price_wei is None:
            raise ProtocolError("The accepted offer is unavailable.", 409)
        _, fee = split_fee(int(listing.price_wei), get_settings().broker_fee_bps)
        if body.sale_price != exact_hbar(listing.price_wei) or body.broker_fee != exact_hbar(fee):
            raise ProtocolError("Settlement terms changed. Review the settlement again.", 409)
    return listing_view(db, buy_listing(db, listing_id=listing_id, actor_id=body.user_id, offer_id=body.offer_id))


@router.post("/api/listings/{listing_id}/cancel")
def cancel(listing_id: int, body: ActorIn, db: Session = Depends(get_write_db, scope="function")):
    return listing_view(db, cancel_expired_sale(db, listing_id=listing_id, actor_id=body.user_id))


@router.get("/api/agents")
def agents():
    return [{"name": name, "source": "registry", "records": records} for name, records in registry().items()]


@router.get("/api/agents/resolve")
def resolve(name: str):
    try:
        return resolve_name(name)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc


@router.get("/api/agents/runs")
def runs(db: Session = Depends(get_db)):
    rows = db.scalars(select(AgentRun).order_by(AgentRun.id.desc())).all()
    return [
        {
            "id": row.id,
            "source": row.source,
            "narration": row.narration,
            "trace": json.loads(row.trace),
            "atLabel": label_time(row.created_at),
        }
        for row in rows
    ]


@router.post("/api/agents/run")
async def run(db: Session = Depends(get_write_db, scope="function")):
    return await run_cycle(db)


def token_amount(value: str) -> str:
    if value.isdigit() and len(value) >= 15:
        return value
    return str(parse_hbar(value))


@router.post("/api/swaps/quote")
async def quote(body: QuoteIn, db: Session = Depends(get_write_db, scope="function")):
    settings = get_settings()
    try:
        amount = token_amount(body.amount)
    except MoneyError as exc:
        raise HTTPException(400, str(exc)) from exc
    payload = {
        "tokenIn": body.token_in or settings.uniswap_token_in,
        "tokenOut": body.token_out or settings.uniswap_token_out,
        "tokenInChainId": body.chain_id or settings.uniswap_chain_id,
        "tokenOutChainId": body.chain_id or settings.uniswap_chain_id,
        "type": "EXACT_INPUT",
        "amount": amount,
        "swapper": body.swapper,
        "slippageTolerance": body.slippage,
        "permitAmount": "EXACT",
    }
    try:
        quoted = await get_swap_quote(payload)
    except Exception as exc:
        raise HTTPException(502, f"Uniswap quote failed: {exc}") from exc
    assessment = assess_quote(quoted, slippage=body.slippage)
    from services.protocol import log

    log(
        db,
        actor_id="broker",
        kind="swap",
        action="get_swap_quote",
        summary=assessment["summary"],
        ref="swap:quote",
    )
    return {"request": payload, "quote": quoted, "assessment": assessment}


@router.post("/api/swaps/approval")
async def approval(body: ApprovalIn):
    settings = get_settings()
    payload = {
        "walletAddress": body.wallet,
        "token": body.token,
        "amount": body.amount,
        "chainId": body.chain_id or settings.uniswap_chain_id,
    }
    try:
        return await check_approval(payload)
    except Exception as exc:
        raise HTTPException(502, f"Approval check failed: {exc}") from exc


@router.post("/api/swaps/build")
async def build(body: BuildIn):
    quote_body = body.quote.get("quote") if isinstance(body.quote.get("quote"), dict) else body.quote
    # The Trading API wants the inner quote object when the client sends our wrapper.
    if body.quote.get("source") == "indicative":
        raise HTTPException(400, "An indicative quote cannot be turned into a transaction.")
    payload: dict = {"quote": quote_body}
    if body.signature or body.permit_data:
        if not body.signature or not body.permit_data:
            raise HTTPException(400, "A Permit2 signature and permitData have to be sent together.")
        payload["signature"] = body.signature
        payload["permitData"] = body.permit_data
    try:
        return await build_swap(payload)
    except Exception as exc:
        raise HTTPException(502, str(exc)) from exc


@router.get("/api/activity")
def activity(db: Session = Depends(get_db)):
    rows = db.scalars(select(Activity).order_by(Activity.id.desc())).all()
    return [activity_view(db, item) for item in rows]


@router.get("/api/ledger")
def ledger(db: Session = Depends(get_db)):
    rows = db.scalars(select(LedgerEntry).order_by(LedgerEntry.id.desc())).all()
    earned = sum(int(item.amount_wei) for item in rows if item.direction == "credit")
    return {"entries": [ledger_view(item) for item in rows], "earned": format_hbar(earned)}


@router.get("/api/studio/access")
def studio_access(user_id: str, db: Session = Depends(get_db)):
    user = user_or_404(db, user_id)
    result = access_for(db, user_id)
    result["user"] = user_view(user)
    return result


@router.post("/api/studio/draft")
async def studio_draft(body: DraftIn, db: Session = Depends(get_db)):
    access = access_for(db, body.user_id)
    if not access["allowed"]:
        raise HTTPException(403, access["reason"])
    text, source = await _draft(body.prompt)
    return {"text": text, "source": source}


@router.get("/api/demo/clock")
def demo_clock(db: Session = Depends(get_db)):
    return clock_view(db)


@router.post("/api/demo/advance")
def demo_advance(body: AdvanceIn, db: Session = Depends(get_write_db, scope="function")):
    if not get_settings().demo_admin_enabled:
        raise HTTPException(403, "Demo administration is disabled.")
    if body.days < 1 or body.days > 365:
        raise HTTPException(400, "Choose between 1 and 365 days.")
    advance(db, body.days * DAY)
    return clock_view(db)


@router.post("/api/demo/reset")
def demo_reset(db: Session = Depends(get_write_db, scope="function")):
    if not get_settings().demo_admin_enabled:
        raise HTTPException(403, "Demo administration is disabled.")
    for table in reversed(Base.metadata.sorted_tables):
        db.execute(delete(table))
    db.flush()
    seed(db)
    return {"ok": True, "clock": clock_view(db)}


@router.get("/a2a/{agent}")
def agent_card(agent: str):
    name = f"{agent}.reclaim.eth"
    records = registry().get(name)
    if records is None:
        raise HTTPException(404, "Unknown agent.")
    return {"name": name, "records": records}


@router.get("/a2a/broker/listings")
def broker_listings(db: Session = Depends(get_db)):
    rows = db.scalars(select(Listing).where(Listing.status.in_(["active", "accepted"]))).all()
    return [listing_view(db, item) for item in rows]


class ExternalOffer(BaseModel):
    buyer_id: str
    listing_id: int
    price: str


@router.post("/a2a/broker/offers")
def broker_offer(body: ExternalOffer, db: Session = Depends(get_write_db, scope="function")):
    created = submit_offer(db, listing_id=body.listing_id, buyer_id=body.buyer_id, price_wei=_money(body.price))
    return {"offerId": created.id, "price": format_hbar(created.price_wei)}


async def _draft(prompt: str) -> tuple[str, str]:
    settings = get_settings()
    if not settings.gemini_api_key:
        return _local_draft(prompt), "local"
    try:
        text = await asyncio.to_thread(_gemini_draft, prompt, settings.gemini_api_key, settings.gemini_model)
        return text, "gemini"
    except Exception:
        return _local_draft(prompt), "local"


def _local_draft(prompt: str) -> str:
    topic = " ".join(prompt.strip().split())
    return (
        f"{topic}\n\n"
        "Open with the decision, then the reason, then what you need from the reader. "
        "Cut any sentence that doesn't change what happens next, name an owner, and put a date on it. "
        "Keep the note under 150 words."
    )


def _gemini_draft(prompt: str, api_key: str, model: str) -> str:
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model=model,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=(
                "You are Reclaim Studio, a premium writing desk. "
                "Rewrite the user's note so it is shorter, specific, and ready to send. "
                "No preamble. Under 180 words."
            )
        ),
    )
    return response.text or _local_draft(prompt)
