from sqlalchemy import Column, Integer, String, Text, Float, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.db_types import IntBool, IsoDateStr, IsoDateTimeStr, IsoTimeStr, PgEnumStr

class TariffAllowedClub(Base):
    __tablename__ = "tariff_allowed_clubs"

    tariff_id = Column(Integer, ForeignKey("membership_tariffs.id", ondelete="CASCADE"), primary_key=True)
    club_id = Column(Integer, ForeignKey("clubs.id", ondelete="CASCADE"), primary_key=True)

class MembershipTariff(Base):
    __tablename__ = "membership_tariffs"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    code = Column(String(50), unique=True, nullable=False)
    description = Column(Text, nullable=True)
    duration_days = Column(Integer, nullable=False)
    price = Column(Float, nullable=False)
    is_multiclub = Column(IntBool(), default=0, nullable=False)
    access_start_time = Column(IsoTimeStr(), default="07:00:00", nullable=False)
    access_end_time = Column(IsoTimeStr(), default="23:00:00", nullable=False)
    is_freeze_allowed = Column(IntBool(), default=1, nullable=False)
    max_freeze_days = Column(Integer, default=0, nullable=False)
    min_freeze_duration = Column(Integer, default=7, nullable=False)
    is_children_only = Column(IntBool(), default=0, nullable=False)
    is_active = Column(IntBool(), default=1, nullable=False)
    created_at = Column(IsoDateTimeStr(), nullable=False)

    memberships = relationship("Membership", back_populates="tariff")
    allowed_clubs = relationship("Club", secondary="tariff_allowed_clubs")

class Membership(Base):
    __tablename__ = "memberships"

    id = Column(Integer, primary_key=True, index=True)
    contract_number = Column(String(50), unique=True, nullable=False)
    client_id = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    tariff_id = Column(Integer, ForeignKey("membership_tariffs.id", ondelete="RESTRICT"), nullable=False)
    home_club_id = Column(Integer, ForeignKey("clubs.id", ondelete="RESTRICT"), nullable=False)
    start_date = Column(IsoDateStr(), nullable=False)
    end_date = Column(IsoDateStr(), nullable=False)
    original_end_date = Column(IsoDateStr(), nullable=False)
    status = Column(
        PgEnumStr("membership_status", "PENDING", "ACTIVE", "FROZEN", "EXPIRED", "TERMINATED"),
        default="PENDING",
        nullable=False,
    )
    remaining_freeze_days = Column(Integer, default=0, nullable=False)
    total_frozen_days = Column(Integer, default=0, nullable=False)
    purchased_at = Column(IsoDateTimeStr(), nullable=False)
    created_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    client = relationship("User", foreign_keys=[client_id], back_populates="memberships")
    tariff = relationship("MembershipTariff", back_populates="memberships")
    home_club = relationship("Club")
    freezes = relationship("MembershipFreeze", back_populates="membership", cascade="all, delete-orphan")

class MembershipFreeze(Base):
    __tablename__ = "membership_freezes"

    id = Column(Integer, primary_key=True, index=True)
    membership_id = Column(Integer, ForeignKey("memberships.id", ondelete="CASCADE"), nullable=False)
    start_date = Column(IsoDateStr(), nullable=False)
    end_date = Column(IsoDateStr(), nullable=False)
    duration_days = Column(Integer, nullable=False)
    reason = Column(Text, nullable=False)
    status = Column(
        PgEnumStr("freeze_status", "REQUESTED", "APPROVED", "ACTIVE", "COMPLETED", "REJECTED", "CANCELLED"),
        default="APPROVED",
        nullable=False,
    )
    requested_at = Column(IsoDateTimeStr(), nullable=False)
    approved_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    cancellation_date = Column(IsoDateTimeStr(), nullable=True)
    notes = Column(Text, nullable=True)

    membership = relationship("Membership", back_populates="freezes")
