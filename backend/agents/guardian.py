from sqlalchemy import select
from sqlalchemy.orm import Session

from clock import now
from models import Product, Purchase
from money import format_hbar
from services.protocol import user_or_404
from services.rules import check_refund_eligibility


def plan(db: Session) -> list[dict]:
    current = now(db)
    purchases = db.scalars(select(Purchase).where(Purchase.status.in_(["funded", "disputed"]))).all()
    actions: list[dict] = []
    if not purchases:
        actions.append(
            {
                "tool": "get_purchase_status",
                "args": {},
                "summary": "No payments are currently held.",
            }
        )
        return actions

    for purchase in purchases:
        product = db.get(Product, purchase.product_id)
        eligible, reason = check_refund_eligibility(purchase.status, purchase.deadline, current)
        name = product.name if product else "payment"
        actions.append(
            {
                "tool": "get_purchase_status",
                "args": {"purchase_id": purchase.id},
                "summary": f"{name} is {purchase.status}. {format_hbar(purchase.amount_wei)} HBAR.",
            }
        )
        actions.append(
            {
                "tool": "check_refund_eligibility",
                "args": {"purchase_id": purchase.id},
                "summary": reason,
            }
        )
        if eligible:
            customer = user_or_404(db, purchase.customer_id)
            actions.append(
                {
                    "tool": "request_refund",
                    "args": {"purchase_id": purchase.id},
                    "summary": f"Refund {format_hbar(purchase.amount_wei)} HBAR to {customer.name}.",
                }
            )
    return actions
