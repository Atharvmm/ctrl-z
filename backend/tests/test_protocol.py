from decimal import Decimal

import pytest
from sqlalchemy import select
from web3 import Web3

from agents.runtime import run_cycle
from clock import now
from db import SessionLocal, get_engine, reset_engine
from integrations.ens import normalize_name, resolve_name
from integrations.uniswap import assess_quote, get_swap_quote
from models import Base, Entitlement, Listing, Purchase, User
from money import format_hbar, to_wei
from seed import seed
from services.protocol import ProtocolError, accept_offer, buy_listing
from services.rules import split_fee


@pytest.fixture()
def db():
    reset_engine()
    engine = get_engine()
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    session = SessionLocal()
    seed(session)
    session.commit()
    yield session
    session.close()
    Base.metadata.drop_all(engine)


def test_fee_split_matches_the_story():
    price = to_wei("64")
    seller, fee = split_fee(price, 200)
    assert format_hbar(fee) == "1.28"
    assert format_hbar(seller) == "62.72"
    assert seller + fee == price


def test_seed_is_ready_for_the_demo(db):
    alice = db.get(User, "alice")
    assert format_hbar(alice.balance_wei) == "80.00"
    late = db.scalar(select(Purchase).where(Purchase.status == "funded"))
    assert late is not None
    assert late.deadline < now(db)
    listing = db.scalar(select(Listing).where(Listing.status == "active"))
    assert format_hbar(listing.min_price_wei) == "60.00"
    assert len(listing_offers(db, listing.id)) == 3


def test_recovery_cycle_refunds_and_accepts_the_best_offer(db):
    import asyncio

    result = asyncio.run(run_cycle(db))
    db.commit()
    assert result["source"] == "policy"
    late = db.scalar(select(Purchase).where(Purchase.product_id == 2))
    assert late.status == "refunded"
    assert format_hbar(db.get(User, "alice").balance_wei) == "180.00"
    listing = db.scalar(select(Listing))
    assert listing.status == "accepted"
    assert listing.buyer_id == "bob"
    assert format_hbar(listing.price_wei) == "64.00"
    text = " ".join(step["summary"] for step in result["trace"])
    assert "50.00" in text
    assert "58.00" in text


def test_resale_moves_access_and_pays_the_broker(db):
    import asyncio

    asyncio.run(run_cycle(db))
    listing = db.scalar(select(Listing))
    buy_listing(db, listing_id=listing.id, actor_id="bob")
    db.commit()

    entitlement = db.get(Entitlement, listing.entitlement_id)
    assert entitlement.owner_id == "bob"
    assert format_hbar(db.get(User, "alice").balance_wei) == "242.72"
    assert format_hbar(db.get(User, "bob").balance_wei) == "136.00"
    assert format_hbar(db.get(User, "broker").balance_wei) == "1.28"

    from services.protocol import access_for

    assert access_for(db, "alice")["allowed"] is False
    assert access_for(db, "bob")["allowed"] is True


def test_broker_cannot_accept_below_the_minimum(db):
    listing = db.scalar(select(Listing).where(Listing.status == "active"))
    low = next(offer for offer in listing_offers(db, listing.id) if format_hbar(offer.price_wei) == "50.00")
    with pytest.raises(ProtocolError):
        accept_offer(db, listing_id=listing.id, offer_id=low.id, actor_id="broker")


def test_ens_registry_resolves_the_broker_without_a_network():
    resolved = resolve_name("broker.reclaim.eth")
    assert resolved["source"] == "registry"
    assert resolved["records"]["agent.capabilities"] == "resale,negotiation"
    assert resolved["records"]["agent.fee.bps"] == "200"
    assert resolved["records"]["agent.payment.chain"] == "296"
    assert Web3.is_address(resolved["records"]["agent.payment.address"])
    with pytest.raises(ValueError):
        normalize_name("not a name")


def test_uniswap_quote_is_indicative_without_a_key():
    import asyncio

    quote = asyncio.run(get_swap_quote(
        {
            "tokenIn": "0x0000000000000000000000000000000000000000",
            "tokenOut": "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238",
            "tokenInChainId": 11155111,
            "tokenOutChainId": 11155111,
            "type": "EXACT_INPUT",
            "amount": str(to_wei("1")),
            "swapper": "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
            "slippageTolerance": 0.5,
        }
    ))
    assert quote["source"] == "indicative"
    assert quote["executable"] is False
    assessment = assess_quote(quote, slippage=0.5)
    assert assessment["worthwhile"] is False
    assert Decimal(assessment["outputAmount"]) == Decimal(3500) * Decimal(10) ** 6


def listing_offers(db, listing_id):
    from models import Offer

    return db.query(Offer).filter(Offer.listing_id == listing_id).all()
