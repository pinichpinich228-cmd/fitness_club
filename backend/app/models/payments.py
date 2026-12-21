from sqlalchemy import Column, Integer, String, Text, Float, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.db_types import IsoDateTimeStr, PgEnumStr

class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(100), unique=True, nullable=False)
    client_id = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    membership_id = Column(Integer, ForeignKey("memberships.id", ondelete="SET NULL"), nullable=True)
    amount = Column(Float, nullable=False)
    currency = Column(String(10), default="RUB", nullable=False)
    status = Column(PgEnumStr("payment_status", "PENDING", "SUCCESS", "FAILED", "REFUNDED"), default="PENDING", nullable=False)
    payment_method = Column(PgEnumStr("payment_method", "CARD_ONLINE", "CARD_POS", "CASH", "SBP", "BANK_TRANSFER"), nullable=False)
    external_transaction_id = Column(String(150), nullable=True)
    error_message = Column(Text, nullable=True)
    processed_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(IsoDateTimeStr(), nullable=False)
    paid_at = Column(IsoDateTimeStr(), nullable=True)

    client = relationship("User", foreign_keys=[client_id])
    membership = relationship("Membership")
    processed_by = relationship("User", foreign_keys=[processed_by_user_id])
