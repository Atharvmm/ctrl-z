from sqlalchemy import select
from sqlalchemy.orm import Session

from clock import now
from models import Entitlement, Listing, Offer, Product
from money import format_hbar
from typing import Optional
from services.protocol import user_or_404
from services.rules import remaining_value


def plan(db: Session, listing_id: Optional[int] = None) -> list[dict]:
    current = now(db)
    actions: list[dict] = [
        {
            "tool": "resolve_agent_identity",
            "args": {"name": "broker.reclaim.eth"},
            "summary": "Resolve the broker before taking offers.",
        }
    ]
    active = select(Listing).where(Listing.status == "active", Listing.expires_at >= current)
    if listing_id is not None:
        active = active.where(Listing.id == listing_id)
    listings = db.scalars(active).all()
    if not listings:
        actions.append(
            {
                "tool": "find_buyers",
                "args": {},
                "summary": "No open listings.",
            }
        )
    for listing in listings:
        entitlement = db.get(Entitlement, listing.entitlement_id)
        product = db.get(Product, entitlement.product_id) if entitlement else None
        value = 0
        if entitlement:
            value = remaining_value(
                int(entitlement.price_wei), entitlement.issued_at, entitlement.expires_at, current
            )
        actions.append(
            {
                "tool": "get_subscription_value",
                "args": {"listing_id": listing.id},
                "summary": (
                    f"{product.name if product else 'Pass'} has {format_hbar(value)} HBAR of term left. "
                    f"Minimum ask is {format_hbar(listing.min_price_wei)} HBAR."
                ),
            }
        )
        offers = db.scalars(select(Offer).where(Offer.listing_id == listing.id, Offer.active.is_(True))).all()
        actions.append(
            {
                "tool": "find_buyers",
                "args": {"listing_id": listing.id},
                "summary": f"{len(offers)} open offer{'s' if len(offers) != 1 else ''}.",
            }
        )
        viable = [
            offer for offer in offers
            if int(offer.price_wei) >= int(listing.min_price_wei)
            and offer.expires_at >= current
            and int(user_or_404(db, offer.buyer_id).balance_wei) >= int(offer.price_wei)
        ]
        best = max(viable, key=lambda offer: int(offer.price_wei), default=None)
        for offer in offers:
            buyer = user_or_404(db, offer.buyer_id)
            price = int(offer.price_wei)
            if best and offer.id == best.id:
                decision = "accept"
                summary = (
                    f"Accept {buyer.name} at {format_hbar(price)} HBAR. "
                    f"It clears the {format_hbar(listing.min_price_wei)} HBAR minimum and is the best bid."
                )
            else:
                decision = "decline"
                summary = (
                    f"Decline {buyer.name} at {format_hbar(price)} HBAR. "
                    f"Counter at the minimum, {format_hbar(listing.min_price_wei)} HBAR."
                )
            actions.append(
                {
                    "tool": "negotiate_offer",
                    "args": {"offer_id": offer.id, "decision": decision, "listing_id": listing.id},
                    "summary": summary,
                }
            )
        if best:
            actions.append(
                {
                    "tool": "accept_offer",
                    "args": {"listing_id": listing.id, "offer_id": best.id},
                    "summary": f"Lock in offer {best.id}.",
                }
            )

    if listing_id is not None:
        return actions

    funded = db.scalars(select(Listing).where(Listing.status == "funded", Listing.transfer_confirmed.is_(True))).all()
    for listing in funded:
        actions.append(
            {
                "tool": "settle_sale",
                "args": {"listing_id": listing.id},
                "summary": "The buyer has funded this resale. Settle it.",
            }
        )
    return actions
