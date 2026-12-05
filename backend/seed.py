import time

from sqlalchemy.orm import Session

from clock import DAY, now
from models import AppState, User
from money import to_wei
from services.protocol import create_listing, create_purchase, fund_purchase, submit_offer

# Public Hardhat accounts. Addresses only — the demo never signs with these keys.
WALLETS = {
    "alice": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    "bob": "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    "studio": "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
    "broker": "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
    "guardian": "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65",
    "auditor": "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc",
    "lane": "0x976EA74026E726554dB657fA54763abd0C3a0aa9",
    "moss": "0x14dC79964da2C08b23698B3D3cc7Ca32193d9955",
}


def seed(db: Session) -> None:
    from models import Product

    db.add(AppState(id=1, offset_seconds=0))
    db.flush()

    people = [
        ("alice", "Alice Chen", "customer", to_wei("300"), True),
        ("bob", "Bob Iyer", "customer", to_wei("200"), True),
        ("studio", "Reclaim Studio", "merchant", 0, True),
        ("lane", "Lane Okonkwo", "customer", to_wei("40"), False),
        ("moss", "Moss Adler", "customer", to_wei("70"), False),
        ("broker", "Broker", "agent", 0, False),
        ("guardian", "Guardian", "agent", 0, False),
        ("auditor", "Auditor", "agent", 0, False),
    ]
    for user_id, name, role, balance, switcher in people:
        db.add(
            User(
                id=user_id,
                name=name,
                role=role,
                wallet_address=WALLETS[user_id],
                balance_wei=str(balance),
                switcher=switcher,
            )
        )
    db.flush()

    pro = Product(
        merchant_id="studio",
        slug="studio-pro",
        name="Annual Pro",
        summary="A year of Reclaim Studio. The pass can be handed to someone else if you stop needing it.",
        price_wei=str(to_wei("120")),
        duration_days=365,
        delivery_days=1,
        transferable=True,
        auto_fulfill=True,
        kind="subscription",
    )
    onboarding = Product(
        merchant_id="studio",
        slug="priority-onboarding",
        name="Priority onboarding",
        summary="A specialist sets the workspace up within seven days. The fee comes back if they don't.",
        price_wei=str(to_wei("100")),
        duration_days=0,
        delivery_days=7,
        transferable=False,
        auto_fulfill=False,
        kind="service",
    )
    db.add_all([pro, onboarding])
    db.flush()

    state = db.get(AppState, 1)
    issued = int(time.time()) - 122 * DAY
    state.offset_seconds = issued - int(time.time())
    db.flush()

    annual = create_purchase(db, customer_id="alice", product_id=pro.id)
    fund_purchase(db, purchase_id=annual.id, actor_id="alice")

    state.offset_seconds = 0
    db.flush()
    late = create_purchase(db, customer_id="alice", product_id=onboarding.id)
    fund_purchase(db, purchase_id=late.id, actor_id="alice")

    state.offset_seconds = 8 * DAY
    db.flush()

    from sqlalchemy import select
    from models import Entitlement

    entitlement = db.scalar(select(Entitlement).where(Entitlement.owner_id == "alice"))
    listing = create_listing(
        db,
        seller_id="alice",
        entitlement_id=entitlement.id,
        min_price_wei=to_wei("60"),
        days=21,
    )
    submit_offer(db, listing_id=listing.id, buyer_id="lane", price_wei=to_wei("50"), days=10)
    submit_offer(db, listing_id=listing.id, buyer_id="moss", price_wei=to_wei("58"), days=10)
    submit_offer(db, listing_id=listing.id, buyer_id="bob", price_wei=to_wei("64"), days=10)
