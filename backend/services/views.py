import re
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from config import get_settings
from clock import label, label_time, now
from models import Activity, Entitlement, LedgerEntry, Listing, Offer, Product, Purchase, User
from money import exact_hbar, format_hbar
from services.protocol import _locking_listing
from services.rules import check_refund_eligibility, remaining_value, split_fee


def user_view(user: User) -> dict:
    return {
        "id": user.id,
        "name": user.name,
        "role": user.role,
        "wallet": user.wallet_address,
        "balance": format_hbar(user.balance_wei),
        "switcher": user.switcher,
    }


def clock_view(db: Session) -> dict:
    current = now(db)
    return {"unix": current, "label": label_time(current)}


def product_view(product: Product) -> dict:
    return {
        "id": product.id,
        "slug": product.slug,
        "merchantId": product.merchant_id,
        "name": product.name,
        "summary": product.summary,
        "price": format_hbar(product.price_wei),
        "durationDays": product.duration_days,
        "deliveryDays": product.delivery_days,
        "transferable": product.transferable,
        "autoFulfill": product.auto_fulfill,
        "kind": product.kind,
    }


def purchase_view(db: Session, purchase: Purchase) -> dict:
    product = db.get(Product, purchase.product_id)
    customer = db.get(User, purchase.customer_id)
    merchant = db.get(User, purchase.merchant_id)
    eligible, reason = check_refund_eligibility(purchase.status, purchase.deadline, now(db))
    return {
        "id": purchase.id,
        "product": product.name if product else "",
        "productId": purchase.product_id,
        "kind": product.kind if product else "",
        "customerId": purchase.customer_id,
        "customer": customer.name if customer else "",
        "merchantId": purchase.merchant_id,
        "merchant": merchant.name if merchant else "",
        "amount": format_hbar(purchase.amount_wei),
        "status": purchase.status,
        "deadline": purchase.deadline,
        "deadlineLabel": label(purchase.deadline),
        "createdLabel": label(purchase.created_at),
        "conditions": purchase.conditions,
        "evidence": purchase.evidence,
        "refundEligible": eligible,
        "refundReason": reason,
        "txRef": purchase.tx_ref,
    }


def entitlement_view(db: Session, entitlement: Entitlement) -> dict:
    product = db.get(Product, entitlement.product_id)
    owner = db.get(User, entitlement.owner_id)
    current = now(db)
    value = remaining_value(int(entitlement.price_wei), entitlement.issued_at, entitlement.expires_at, current)
    locking = _locking_listing(db, entitlement.id)
    active = not entitlement.revoked and entitlement.expires_at > current and locking is None
    return {
        "id": entitlement.id,
        "product": product.name if product else "",
        "productId": entitlement.product_id,
        "slug": product.slug if product else "",
        "ownerId": entitlement.owner_id,
        "owner": owner.name if owner else "",
        "merchantId": entitlement.merchant_id,
        "issuedLabel": label(entitlement.issued_at),
        "expiresLabel": label(entitlement.expires_at),
        "expiresAt": entitlement.expires_at,
        "revoked": entitlement.revoked,
        "transferable": entitlement.transferable,
        "remaining": format_hbar(value),
        "price": format_hbar(entitlement.price_wei),
        "active": active,
        "lockedListingId": locking.id if locking else None,
    }


def listing_view(db: Session, listing: Listing) -> dict:
    entitlement = db.get(Entitlement, listing.entitlement_id)
    seller = db.get(User, listing.seller_id)
    buyer = db.get(User, listing.buyer_id) if listing.buyer_id else None
    offers = db.scalars(select(Offer).where(Offer.listing_id == listing.id)).all()
    price = int(listing.price_wei or 0)
    proceeds, fee = split_fee(price, get_settings().broker_fee_bps)
    value = "0.00"
    product_name = ""
    if entitlement:
        value = entitlement_view(db, entitlement)["remaining"]
        product = db.get(Product, entitlement.product_id)
        product_name = product.name if product else ""
    return {
        "id": listing.id,
        "entitlementId": listing.entitlement_id,
        "product": product_name,
        "sellerId": listing.seller_id,
        "seller": seller.name if seller else "",
        "buyerId": listing.buyer_id,
        "buyer": buyer.name if buyer else None,
        "minPrice": exact_hbar(listing.min_price_wei),
        "price": exact_hbar(price) if price else None,
        "fee": exact_hbar(fee),
        "proceeds": exact_hbar(proceeds),
        "acceptedOfferId": listing.accepted_offer_id,
        "status": listing.status,
        "expiresLabel": label(listing.expires_at),
        "expiresAt": listing.expires_at,
        "remaining": value,
        "originalPrice": format_hbar(entitlement.price_wei) if entitlement else None,
        "transferConfirmed": listing.transfer_confirmed,
        "offers": [offer_view(db, offer, listing) for offer in sorted(offers, key=lambda item: int(item.price_wei), reverse=True)],
    }


def offer_view(db: Session, offer: Offer, listing: Listing) -> dict:
    buyer = db.get(User, offer.buyer_id)
    price = int(offer.price_wei)
    minimum = int(listing.min_price_wei)
    return {
        "id": offer.id,
        "buyerId": offer.buyer_id,
        "buyer": buyer.name if buyer else "",
        "price": exact_hbar(price),
        "active": offer.active,
        "note": offer.note,
        "aboveMinimum": price >= minimum,
        "expiresLabel": label(offer.expires_at),
    }


def activity_view(db: Session, activity: Activity) -> dict:
    actor = db.get(User, activity.actor_id)
    return {
        "id": activity.id,
        "at": activity.created_at,
        "atLabel": label_time(activity.created_at),
        "actorId": activity.actor_id,
        "actor": actor.name if actor else activity.actor_id,
        "kind": activity.kind,
        "action": activity.action,
        "summary": activity.summary,
        "ref": activity.ref,
        "txRef": activity.tx_ref,
        "explorer": _explorer(activity.tx_ref) if activity.action == "claim_timeout_refund" else None,
    }


def ledger_view(entry: LedgerEntry) -> dict:
    return {
        "id": entry.id,
        "atLabel": label_time(entry.created_at),
        "agentId": entry.agent_id,
        "direction": entry.direction,
        "amount": format_hbar(entry.amount_wei),
        "memo": entry.memo,
        "ref": entry.ref,
    }


def dashboard(db: Session, user: User) -> dict:
    current = now(db)
    if user.role == "merchant":
        purchases = db.scalars(select(Purchase).where(Purchase.merchant_id == user.id)).all()
        held = sum(int(item.amount_wei) for item in purchases if item.status in {"funded", "disputed"})
        released = sum(int(item.amount_wei) for item in purchases if item.status == "released")
        return {
            "user": user_view(user),
            "clock": clock_view(db),
            "role": "merchant",
            "stats": {
                "held": format_hbar(held),
                "released": format_hbar(released),
                "balance": format_hbar(user.balance_wei),
            },
            "purchases": [purchase_view(db, item) for item in purchases],
            "products": [product_view(item) for item in db.scalars(select(Product).where(Product.merchant_id == user.id)).all()],
        }

    purchases = db.scalars(select(Purchase).where(Purchase.customer_id == user.id)).all()
    entitlements = db.scalars(select(Entitlement).where(Entitlement.owner_id == user.id)).all()
    protected = sum(int(item.amount_wei) for item in purchases if item.status in {"funded", "disputed"})
    recoverable = 0
    for entitlement in entitlements:
        if entitlement.revoked or entitlement.expires_at <= current:
            continue
        recoverable += remaining_value(int(entitlement.price_wei), entitlement.issued_at, entitlement.expires_at, current)
    refunded = sum(int(item.amount_wei) for item in purchases if item.status == "refunded")
    sales = db.scalars(select(Listing).where(Listing.seller_id == user.id, Listing.status == "settled")).all()
    resale = 0
    for listing in sales:
        if listing.price_wei:
            from services.rules import split_fee
            from config import get_settings

            seller_amount, _fee = split_fee(int(listing.price_wei), get_settings().broker_fee_bps)
            resale += seller_amount
    bought = db.scalars(select(Listing).where(Listing.buyer_id == user.id, Listing.status == "accepted")).all()
    return {
        "user": user_view(user),
        "clock": clock_view(db),
        "role": "customer",
        "stats": {
            "protected": format_hbar(protected),
            "recoverable": format_hbar(recoverable),
            "recovered": format_hbar(refunded + resale),
            "balance": format_hbar(user.balance_wei),
        },
        "purchases": [purchase_view(db, item) for item in purchases],
        "entitlements": [entitlement_view(db, item) for item in entitlements],
        "awaitingPayment": [listing_view(db, item) for item in bought],
    }


def _explorer(tx_ref: Optional[str]) -> Optional[str]:
    if tx_ref and re.fullmatch(r"0x[0-9a-fA-F]{64}", tx_ref):
        return f"https://hashscan.io/testnet/transaction/{tx_ref}"
    return None
