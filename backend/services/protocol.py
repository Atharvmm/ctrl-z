from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from clock import DAY, now
from config import get_settings
from models import Activity, Entitlement, LedgerEntry, Listing, Offer, Product, Purchase, User
from money import format_hbar
from services.rules import check_refund_eligibility, split_fee

OPEN_LISTING = {"active", "accepted", "funded"}


class ProtocolError(Exception):
    def __init__(self, message: str, status: int = 400):
        self.message = message
        self.status = status
        super().__init__(message)


def user_or_404(db: Session, user_id: str) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise ProtocolError("Unknown participant.", 404)
    return user


def _purchase(db: Session, purchase_id: int) -> Purchase:
    purchase = db.get(Purchase, purchase_id)
    if purchase is None:
        raise ProtocolError("Unknown payment.", 404)
    return purchase


def _listing(db: Session, listing_id: int) -> Listing:
    listing = db.get(Listing, listing_id)
    if listing is None:
        raise ProtocolError("Unknown listing.", 404)
    return listing


def _credit(db: Session, user_id: str, amount: int) -> None:
    user = user_or_404(db, user_id)
    user.balance_wei = str(int(user.balance_wei) + amount)


def _debit(db: Session, user_id: str, amount: int) -> None:
    user = user_or_404(db, user_id)
    balance = int(user.balance_wei)
    if balance < amount:
        raise ProtocolError(f"{user.name} does not have enough HBAR for this.")
    user.balance_wei = str(balance - amount)


def log(
    db: Session,
    *,
    actor_id: str,
    kind: str,
    action: str,
    summary: str,
    ref: Optional[str] = None,
    tx_ref: Optional[str] = None,
) -> None:
    db.add(
        Activity(
            created_at=now(db),
            actor_id=actor_id,
            kind=kind,
            action=action,
            summary=summary,
            ref=ref,
            tx_ref=tx_ref,
        )
    )


def _product(db: Session, product_id: int) -> Product:
    product = db.get(Product, product_id)
    if product is None:
        raise ProtocolError("Unknown product.", 404)
    return product


def create_product(
    db: Session,
    *,
    merchant_id: str,
    name: str,
    summary: str,
    price_wei: int,
    duration_days: int,
    delivery_days: int,
    transferable: bool,
    auto_fulfill: bool,
    kind: str,
) -> Product:
    merchant = user_or_404(db, merchant_id)
    if merchant.role != "merchant":
        raise ProtocolError("Only a merchant can add a product.")
    if not name.strip():
        raise ProtocolError("Name the product.")
    if delivery_days < 1:
        raise ProtocolError("Delivery needs at least one day.")
    slug = "-".join(name.lower().split())[:48] or "product"
    base = slug
    suffix = 2
    while db.scalar(select(Product).where(Product.slug == slug)):
        slug = f"{base}-{suffix}"
        suffix += 1
    product = Product(
        merchant_id=merchant_id,
        slug=slug,
        name=name.strip(),
        summary=summary.strip(),
        price_wei=str(price_wei),
        duration_days=duration_days,
        delivery_days=delivery_days,
        transferable=transferable,
        auto_fulfill=auto_fulfill,
        kind=kind if kind in {"subscription", "service"} else "service",
    )
    db.add(product)
    db.flush()
    log(db, actor_id=merchant_id, kind="merchant", action="create_product", summary=f"Added {product.name}.", ref=f"product:{product.id}")
    return product


def create_purchase(db: Session, *, customer_id: str, product_id: int) -> Purchase:
    customer = user_or_404(db, customer_id)
    if customer.role != "customer":
        raise ProtocolError("Only a customer can start a protected payment.")
    product = _product(db, product_id)
    merchant = user_or_404(db, product.merchant_id)
    current = now(db)
    deadline = current + product.delivery_days * DAY
    conditions = (
        f"{merchant.name} delivers {product.name} by the deadline. "
        "If delivery is not confirmed, the full amount returns to the customer."
    )
    purchase = Purchase(
        customer_id=customer_id,
        merchant_id=product.merchant_id,
        product_id=product.id,
        amount_wei=product.price_wei,
        status="created",
        deadline=deadline,
        created_at=current,
        conditions=conditions,
    )
    db.add(purchase)
    db.flush()
    log(
        db,
        actor_id=customer_id,
        kind="escrow",
        action="create_purchase",
        summary=f"{customer.name} opened a protected payment for {product.name}.",
        ref=f"purchase:{purchase.id}",
        tx_ref=f"coord:purchase:{purchase.id}:create",
    )
    return purchase


def fund_purchase(db: Session, *, purchase_id: int, actor_id: str) -> Purchase:
    purchase = _purchase(db, purchase_id)
    if purchase.status != "created":
        raise ProtocolError("This payment is not waiting for funds.")
    if actor_id != purchase.customer_id:
        raise ProtocolError("Only the customer can fund this payment.")
    if now(db) > purchase.deadline:
        raise ProtocolError("The delivery deadline has already passed.")
    amount = int(purchase.amount_wei)
    _debit(db, purchase.customer_id, amount)
    purchase.status = "funded"
    purchase.tx_ref = f"coord:purchase:{purchase.id}:fund"
    product = _product(db, purchase.product_id)
    log(
        db,
        actor_id=actor_id,
        kind="escrow",
        action="fund_purchase",
        summary=f"{format_hbar(amount)} HBAR is locked until {product.name} is delivered.",
        ref=f"purchase:{purchase.id}",
        tx_ref=purchase.tx_ref,
    )
    if product.auto_fulfill:
        _confirm(db, purchase, evidence="Access issued when the payment locked.")
        _release(db, purchase, actor_id=purchase.merchant_id)
    return purchase


def confirm_delivery(db: Session, *, purchase_id: int, actor_id: str, evidence: str) -> Purchase:
    purchase = _purchase(db, purchase_id)
    if actor_id != purchase.merchant_id:
        raise ProtocolError("Only the merchant can confirm delivery.")
    if purchase.status not in {"funded", "disputed"}:
        raise ProtocolError("There is no locked payment to confirm.")
    if not evidence.strip():
        raise ProtocolError("Add a short note about what was delivered.")
    _confirm(db, purchase, evidence=evidence.strip())
    return purchase


def _confirm(db: Session, purchase: Purchase, evidence: str) -> None:
    purchase.status = "delivered"
    purchase.evidence = evidence
    log(
        db,
        actor_id=purchase.merchant_id,
        kind="escrow",
        action="confirm_delivery",
        summary=evidence,
        ref=f"purchase:{purchase.id}",
        tx_ref=f"coord:purchase:{purchase.id}:deliver",
    )


def raise_dispute(db: Session, *, purchase_id: int, actor_id: str) -> Purchase:
    purchase = _purchase(db, purchase_id)
    if actor_id != purchase.customer_id:
        raise ProtocolError("Only the customer can raise a dispute.")
    if purchase.status != "funded":
        raise ProtocolError("Only a locked payment can be disputed.")
    purchase.status = "disputed"
    log(
        db,
        actor_id=actor_id,
        kind="escrow",
        action="raise_dispute",
        summary="The customer flagged this payment. A refund is still available if the deadline passes.",
        ref=f"purchase:{purchase.id}",
    )
    return purchase


def claim_timeout_refund(db: Session, *, purchase_id: int, actor_id: str) -> Purchase:
    purchase = _purchase(db, purchase_id)
    if actor_id not in {purchase.customer_id, "guardian"}:
        raise ProtocolError("Only the customer or Guardian can claim this refund.", 403)
    if purchase.status == "refunded":
        return purchase
    current = now(db)
    eligible, reason = check_refund_eligibility(purchase.status, purchase.deadline, current)
    if not eligible:
        raise ProtocolError(reason)
    amount = int(purchase.amount_wei)
    chain_hash = _maybe_submit_refund(db, purchase)
    purchase.status = "refunded"
    purchase.settled_at = current
    purchase.tx_ref = f"coord:purchase:{purchase.id}:refund"
    _credit(db, purchase.customer_id, amount)
    if chain_hash:
        purchase.tx_ref = chain_hash
    customer = user_or_404(db, purchase.customer_id)
    log(
        db,
        actor_id=actor_id,
        kind="escrow",
        action="claim_timeout_refund",
        summary=f"{format_hbar(amount)} HBAR returned to {customer.name}. The deadline passed without delivery.",
        ref=f"purchase:{purchase.id}",
        tx_ref=purchase.tx_ref,
    )
    db.add(
        LedgerEntry(
            created_at=current,
            agent_id="guardian",
            direction="credit",
            amount_wei="0",
            memo=f"Refund executed for purchase {purchase.id}. Gas is the only cost; the customer received the full amount.",
            ref=f"purchase:{purchase.id}",
        )
    )
    return purchase


def release_payment(db: Session, *, purchase_id: int, actor_id: str) -> Purchase:
    purchase = _purchase(db, purchase_id)
    if purchase.status != "delivered":
        raise ProtocolError("Payment can be released only after delivery is confirmed.")
    _release(db, purchase, actor_id=actor_id)
    return purchase


def _release(db: Session, purchase: Purchase, actor_id: str) -> None:
    if purchase.status != "delivered":
        raise ProtocolError("Payment can be released only after delivery is confirmed.")
    amount = int(purchase.amount_wei)
    current = now(db)
    purchase.status = "released"
    purchase.settled_at = current
    _credit(db, purchase.merchant_id, amount)
    product = _product(db, purchase.product_id)
    log(
        db,
        actor_id=actor_id,
        kind="escrow",
        action="release_payment",
        summary=f"{format_hbar(amount)} HBAR released to the merchant for {product.name}.",
        ref=f"purchase:{purchase.id}",
        tx_ref=f"coord:purchase:{purchase.id}:release",
    )
    if product.duration_days > 0:
        _issue_entitlement(db, purchase, product)


def _issue_entitlement(db: Session, purchase: Purchase, product: Product) -> Entitlement:
    current = now(db)
    entitlement = Entitlement(
        product_id=product.id,
        merchant_id=purchase.merchant_id,
        owner_id=purchase.customer_id,
        purchase_id=purchase.id,
        issued_at=current,
        expires_at=current + product.duration_days * DAY,
        revoked=False,
        transferable=product.transferable,
        price_wei=purchase.amount_wei,
        duration_days=product.duration_days,
    )
    db.add(entitlement)
    db.flush()
    owner = user_or_404(db, purchase.customer_id)
    log(
        db,
        actor_id=purchase.merchant_id,
        kind="entitlement",
        action="issue_entitlement",
        summary=f"{product.name} access issued to {owner.name}.",
        ref=f"entitlement:{entitlement.id}",
        tx_ref=f"coord:entitlement:{entitlement.id}:issue",
    )
    return entitlement


def authorize_transfer(db: Session, *, entitlement_id: int, actor_id: str) -> Entitlement:
    entitlement = db.get(Entitlement, entitlement_id)
    if entitlement is None:
        raise ProtocolError("Unknown access pass.", 404)
    if actor_id != entitlement.merchant_id:
        raise ProtocolError("Only the merchant can authorize a transfer.")
    entitlement.transferable = True
    log(
        db,
        actor_id=actor_id,
        kind="entitlement",
        action="authorize_transfer",
        summary="The merchant authorized this pass to be resold.",
        ref=f"entitlement:{entitlement.id}",
    )
    return entitlement


def revoke_entitlement(db: Session, *, entitlement_id: int, actor_id: str) -> Entitlement:
    entitlement = db.get(Entitlement, entitlement_id)
    if entitlement is None:
        raise ProtocolError("Unknown access pass.", 404)
    if actor_id != entitlement.merchant_id:
        raise ProtocolError("Only the merchant can revoke access.")
    locking = db.scalar(
        select(Listing).where(Listing.entitlement_id == entitlement.id, Listing.status.in_(OPEN_LISTING))
    )
    if locking and locking.status == "funded":
        raise ProtocolError("This pass is in a funded resale and cannot be revoked.")
    entitlement.revoked = True
    if locking:
        locking.status = "cancelled"
    log(
        db,
        actor_id=actor_id,
        kind="entitlement",
        action="revoke_entitlement",
        summary="The merchant revoked this access pass.",
        ref=f"entitlement:{entitlement.id}",
    )
    return entitlement


def _locking_listing(db: Session, entitlement_id: int) -> Optional[Listing]:
    return db.scalar(select(Listing).where(Listing.entitlement_id == entitlement_id, Listing.status.in_(OPEN_LISTING)))


def access_for(db: Session, user_id: str, slug: str = "studio-pro") -> dict:
    current = now(db)
    product = db.scalar(select(Product).where(Product.slug == slug))
    if product is None:
        return {"allowed": False, "reason": "Studio is not available."}
    entitlements = db.scalars(
        select(Entitlement).where(
            Entitlement.owner_id == user_id,
            Entitlement.product_id == product.id,
            Entitlement.revoked.is_(False),
        )
    ).all()
    for entitlement in entitlements:
        if entitlement.expires_at <= current:
            continue
        locking = _locking_listing(db, entitlement.id)
        if locking:
            return {
                "allowed": False,
                "reason": "This pass is locked in a resale, so access is paused.",
                "entitlement_id": entitlement.id,
                "listing_id": locking.id,
            }
        return {"allowed": True, "reason": "Access is active.", "entitlement_id": entitlement.id}
    return {"allowed": False, "reason": "No active Studio pass for this account."}


def create_listing(
    db: Session, *, seller_id: str, entitlement_id: int, min_price_wei: int, days: int
) -> Listing:
    seller = user_or_404(db, seller_id)
    entitlement = db.get(Entitlement, entitlement_id)
    if entitlement is None:
        raise ProtocolError("Unknown access pass.", 404)
    if entitlement.owner_id != seller_id:
        raise ProtocolError("Only the pass holder can list it.")
    current = now(db)
    if entitlement.revoked or entitlement.expires_at <= current:
        raise ProtocolError("This pass is no longer active.")
    if not entitlement.transferable:
        raise ProtocolError("The merchant has not authorized a transfer.")
    if _locking_listing(db, entitlement.id):
        raise ProtocolError("This pass is already listed.")
    if days < 1:
        raise ProtocolError("Choose a listing window of at least a day.")
    expires_at = current + days * DAY
    if expires_at >= entitlement.expires_at:
        expires_at = entitlement.expires_at - 3600
    if expires_at <= current:
        raise ProtocolError("The pass expires too soon to list.")
    listing = Listing(
        entitlement_id=entitlement.id,
        seller_id=seller_id,
        min_price_wei=str(min_price_wei),
        expires_at=expires_at,
        status="active",
    )
    db.add(listing)
    db.flush()
    log(
        db,
        actor_id=seller_id,
        kind="market",
        action="create_listing",
        summary=f"{seller.name} listed the pass. Minimum {format_hbar(min_price_wei)} HBAR. Access is paused while it is listed.",
        ref=f"listing:{listing.id}",
        tx_ref=f"coord:listing:{listing.id}:create",
    )
    return listing


def submit_offer(
    db: Session, *, listing_id: int, buyer_id: str, price_wei: int, days: int = 7, note: Optional[str] = None
) -> Offer:
    listing = _listing(db, listing_id)
    if listing.status != "active" or now(db) > listing.expires_at:
        raise ProtocolError("This listing is not taking offers.")
    if buyer_id == listing.seller_id:
        raise ProtocolError("The seller cannot bid on their own pass.")
    buyer = user_or_404(db, buyer_id)
    if buyer.role != "customer":
        raise ProtocolError("Offers come from buyers.")
    current = now(db)
    expires_at = current + max(days, 1) * DAY
    offer = Offer(
        listing_id=listing.id,
        buyer_id=buyer_id,
        price_wei=str(price_wei),
        expires_at=expires_at,
        active=True,
        note=note,
    )
    db.add(offer)
    db.flush()
    log(
        db,
        actor_id=buyer_id,
        kind="market",
        action="submit_offer",
        summary=f"{buyer.name} offered {format_hbar(price_wei)} HBAR.",
        ref=f"listing:{listing.id}",
    )
    return offer


def accept_offer(db: Session, *, listing_id: int, offer_id: int, actor_id: str) -> Listing:
    listing = _listing(db, listing_id)
    offer = db.get(Offer, offer_id)
    if offer is None or offer.listing_id != listing.id or not offer.active:
        raise ProtocolError("That offer is not available.")
    if listing.status != "active":
        raise ProtocolError("This listing is no longer open.")
    if actor_id not in {listing.seller_id, "broker"}:
        raise ProtocolError("Only the seller or the broker can accept an offer.")
    if now(db) > listing.expires_at:
        raise ProtocolError("This listing has expired.")
    if now(db) > offer.expires_at:
        raise ProtocolError("That offer has expired.")
    if int(offer.price_wei) < int(listing.min_price_wei):
        raise ProtocolError("The offer is below the seller's minimum.")
    listing.status = "accepted"
    listing.accepted_offer_id = offer.id
    listing.buyer_id = offer.buyer_id
    listing.price_wei = offer.price_wei
    offer.active = False
    buyer = user_or_404(db, offer.buyer_id)
    log(
        db,
        actor_id=actor_id,
        kind="market",
        action="accept_offer",
        summary=f"Accepted {buyer.name}'s offer of {format_hbar(offer.price_wei)} HBAR.",
        ref=f"listing:{listing.id}",
    )
    return listing


def fund_resale(db: Session, *, listing_id: int, actor_id: str) -> Listing:
    listing = _listing(db, listing_id)
    if listing.status != "accepted":
        raise ProtocolError("Accept an offer before funding the resale.")
    if actor_id != listing.buyer_id:
        raise ProtocolError("Only the accepted buyer can fund this resale.")
    if now(db) > listing.expires_at:
        raise ProtocolError("This listing has expired.")
    amount = int(listing.price_wei or 0)
    _debit(db, actor_id, amount)
    listing.status = "funded"
    buyer = user_or_404(db, actor_id)
    log(
        db,
        actor_id=actor_id,
        kind="market",
        action="fund_resale",
        summary=f"{buyer.name} locked {format_hbar(amount)} HBAR for the resale.",
        ref=f"listing:{listing.id}",
        tx_ref=f"coord:listing:{listing.id}:fund",
    )
    return listing


def confirm_transfer(db: Session, *, listing_id: int, actor_id: str) -> Listing:
    listing = _listing(db, listing_id)
    if listing.status != "funded":
        raise ProtocolError("Fund the resale before confirming the handoff.")
    if actor_id not in {listing.seller_id, listing.buyer_id}:
        raise ProtocolError("Only the buyer or seller can confirm the handoff.")
    listing.transfer_confirmed = True
    log(
        db,
        actor_id=actor_id,
        kind="market",
        action="confirm_transfer",
        summary="The handoff is confirmed. Settlement can move the pass.",
        ref=f"listing:{listing.id}",
    )
    return listing


def settle_resale(db: Session, *, listing_id: int, actor_id: str) -> Listing:
    listing = _listing(db, listing_id)
    if listing.status != "funded" or not listing.transfer_confirmed:
        raise ProtocolError("Confirm the funded handoff before settlement.")
    if actor_id not in {listing.seller_id, listing.buyer_id, "broker"}:
        raise ProtocolError("This participant cannot settle the resale.", 403)
    if now(db) > listing.expires_at:
        raise ProtocolError("This listing has expired.")
    entitlement = db.get(Entitlement, listing.entitlement_id)
    if entitlement is None or entitlement.revoked or entitlement.expires_at <= now(db):
        raise ProtocolError("The pass expired or was revoked before settlement.")
    if entitlement.owner_id != listing.seller_id or not entitlement.transferable:
        raise ProtocolError("The seller no longer has a transferable pass.")
    price = int(listing.price_wei or 0)
    seller_amount, fee = split_fee(price, get_settings().broker_fee_bps)
    current = now(db)
    listing.status = "settled"
    _credit(db, listing.seller_id, seller_amount)
    if fee:
        _credit(db, "broker", fee)
    buyer_id = listing.buyer_id or ""
    entitlement.owner_id = buyer_id
    seller = user_or_404(db, listing.seller_id)
    buyer = user_or_404(db, buyer_id)
    log(
        db,
        actor_id=actor_id,
        kind="market",
        action="settle_resale",
        summary=(
            f"{buyer.name} received the pass. {seller.name} received {format_hbar(seller_amount)} HBAR. "
            f"The broker kept {format_hbar(fee)} HBAR."
        ),
        ref=f"listing:{listing.id}",
        tx_ref=f"coord:listing:{listing.id}:settle",
    )
    db.add(
        LedgerEntry(
            created_at=current,
            agent_id="broker",
            direction="credit",
            amount_wei=str(fee),
            memo=f"Commission on listing {listing.id}.",
            ref=f"listing:{listing.id}",
        )
    )
    return listing


def buy_listing(db: Session, *, listing_id: int, actor_id: str, offer_id: Optional[int] = None) -> Listing:
    listing = _listing(db, listing_id)
    if actor_id != listing.buyer_id:
        raise ProtocolError("Only the accepted buyer can buy this pass.", 403)
    if offer_id is not None and offer_id != listing.accepted_offer_id:
        raise ProtocolError("The accepted offer changed. Review the settlement again.", 409)
    if listing.status == "settled":
        return listing
    if listing.status == "accepted":
        fund_resale(db, listing_id=listing_id, actor_id=actor_id)
    if not listing.transfer_confirmed:
        confirm_transfer(db, listing_id=listing_id, actor_id=actor_id)
    return settle_resale(db, listing_id=listing_id, actor_id=actor_id)


def cancel_expired_sale(db: Session, *, listing_id: int, actor_id: str) -> Listing:
    listing = _listing(db, listing_id)
    if listing.status not in OPEN_LISTING:
        raise ProtocolError("This listing cannot be cancelled.")
    if now(db) <= listing.expires_at:
        raise ProtocolError("The listing has not expired.")
    if listing.status == "funded" and listing.buyer_id and listing.price_wei:
        _credit(db, listing.buyer_id, int(listing.price_wei))
    listing.status = "cancelled"
    log(
        db,
        actor_id=actor_id,
        kind="market",
        action="cancel_expired_sale",
        summary="The listing expired. The pass returned to the seller.",
        ref=f"listing:{listing.id}",
        tx_ref=f"coord:listing:{listing.id}:cancel",
    )
    return listing


def _maybe_submit_refund(db: Session, purchase: Purchase) -> str:
    settings = get_settings()
    if settings.chain_mode != "hedera":
        return ""
    if not all((settings.escrow_contract_address, settings.agent_private_key, settings.hedera_refund_purchase_id,
                settings.hedera_refund_customer, settings.hedera_refund_merchant)):
        raise ProtocolError("Configure the escrow, testnet participants, agent key and Hedera purchase ID first.", 503)
    product = _product(db, purchase.product_id)
    if (purchase.customer_id, purchase.merchant_id, product.slug) != ("alice", "studio", "priority-onboarding"):
        raise ProtocolError("Hedera mode is bound to the prepared Priority onboarding refund.", 409)
    prepared_id = db.scalar(select(Purchase.id).where(
        Purchase.product_id == product.id, Purchase.customer_id == "alice"
    ).order_by(Purchase.id).limit(1))
    if purchase.id != prepared_id:
        raise ProtocolError("This payment is not bound to the configured Hedera escrow.", 409)
    try:
        from integrations.hedera import submit_refund

        return submit_refund(
            settings.hedera_refund_purchase_id,
            settings.hedera_refund_customer,
            settings.hedera_refund_merchant,
            int(purchase.amount_wei),
            product.slug,
        )
    except Exception as exc:
        raise ProtocolError("Hedera has not confirmed a matching refund. Check the escrow and retry.", 502) from exc
