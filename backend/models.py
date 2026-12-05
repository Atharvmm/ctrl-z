from typing import Optional

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String)
    role: Mapped[str] = mapped_column(String)
    wallet_address: Mapped[str] = mapped_column(String)
    balance_wei: Mapped[str] = mapped_column(String, default="0")
    switcher: Mapped[bool] = mapped_column(Boolean, default=False)


class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    merchant_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    slug: Mapped[str] = mapped_column(String, unique=True)
    name: Mapped[str] = mapped_column(String)
    summary: Mapped[str] = mapped_column(Text)
    price_wei: Mapped[str] = mapped_column(String)
    duration_days: Mapped[int] = mapped_column(Integer, default=0)
    delivery_days: Mapped[int] = mapped_column(Integer)
    transferable: Mapped[bool] = mapped_column(Boolean, default=False)
    auto_fulfill: Mapped[bool] = mapped_column(Boolean, default=False)
    kind: Mapped[str] = mapped_column(String)


class Purchase(Base):
    __tablename__ = "purchases"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    merchant_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    amount_wei: Mapped[str] = mapped_column(String)
    status: Mapped[str] = mapped_column(String)
    deadline: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[int] = mapped_column(Integer)
    settled_at: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    conditions: Mapped[str] = mapped_column(Text)
    evidence: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    tx_ref: Mapped[Optional[str]] = mapped_column(String, nullable=True)


class Entitlement(Base):
    __tablename__ = "entitlements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    merchant_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    owner_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    purchase_id: Mapped[Optional[int]] = mapped_column(ForeignKey("purchases.id"), nullable=True)
    issued_at: Mapped[int] = mapped_column(Integer)
    expires_at: Mapped[int] = mapped_column(Integer)
    revoked: Mapped[bool] = mapped_column(Boolean, default=False)
    transferable: Mapped[bool] = mapped_column(Boolean, default=False)
    price_wei: Mapped[str] = mapped_column(String)
    duration_days: Mapped[int] = mapped_column(Integer)


class Listing(Base):
    __tablename__ = "listings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    entitlement_id: Mapped[int] = mapped_column(ForeignKey("entitlements.id"))
    seller_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    buyer_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id"), nullable=True)
    min_price_wei: Mapped[str] = mapped_column(String)
    price_wei: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    accepted_offer_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    expires_at: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String)
    transfer_confirmed: Mapped[bool] = mapped_column(Boolean, default=False)


class Offer(Base):
    __tablename__ = "offers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    listing_id: Mapped[int] = mapped_column(ForeignKey("listings.id"))
    buyer_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    price_wei: Mapped[str] = mapped_column(String)
    expires_at: Mapped[int] = mapped_column(Integer)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class Activity(Base):
    __tablename__ = "activities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    created_at: Mapped[int] = mapped_column(Integer)
    actor_id: Mapped[str] = mapped_column(String)
    kind: Mapped[str] = mapped_column(String)
    action: Mapped[str] = mapped_column(String)
    summary: Mapped[str] = mapped_column(Text)
    ref: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    tx_ref: Mapped[Optional[str]] = mapped_column(String, nullable=True)


class LedgerEntry(Base):
    __tablename__ = "ledger"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    created_at: Mapped[int] = mapped_column(Integer)
    agent_id: Mapped[str] = mapped_column(String)
    direction: Mapped[str] = mapped_column(String)
    amount_wei: Mapped[str] = mapped_column(String)
    memo: Mapped[str] = mapped_column(Text)
    ref: Mapped[Optional[str]] = mapped_column(String, nullable=True)


class AgentRun(Base):
    __tablename__ = "agent_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    created_at: Mapped[int] = mapped_column(Integer)
    source: Mapped[str] = mapped_column(String)
    narration: Mapped[str] = mapped_column(Text)
    trace: Mapped[str] = mapped_column(Text)


class AppState(Base):
    __tablename__ = "app_state"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    offset_seconds: Mapped[int] = mapped_column(Integer, default=0)
