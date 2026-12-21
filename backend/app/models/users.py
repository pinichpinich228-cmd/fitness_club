from sqlalchemy import Column, Integer, String, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.db_types import IntBool, IsoDateStr, IsoDateTimeStr

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    role_id = Column(Integer, ForeignKey("roles.id", ondelete="RESTRICT"), nullable=False)
    email = Column(String(150), unique=True, nullable=False, index=True)
    phone = Column(String(50), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    middle_name = Column(String(100), nullable=True)
    home_club_id = Column(Integer, ForeignKey("clubs.id", ondelete="SET NULL"), nullable=True)
    is_active = Column(IntBool(), default=1, nullable=False)
    created_at = Column(IsoDateTimeStr(), nullable=False)
    updated_at = Column(IsoDateTimeStr(), nullable=False)

    role = relationship("Role", back_populates="users")
    home_club = relationship("Club", foreign_keys=[home_club_id])
    client_profile = relationship("ClientProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    trainer_profile = relationship("TrainerProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    memberships = relationship("Membership", foreign_keys="Membership.client_id", back_populates="client")
    bookings = relationship("Booking", foreign_keys="Booking.client_id", back_populates="client")

    @property
    def full_name(self) -> str:
        parts = [self.last_name, self.first_name, self.middle_name or ""]
        return " ".join([p for p in parts if p]).strip()

class ClientProfile(Base):
    __tablename__ = "client_profiles"

    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    birth_date = Column(IsoDateStr(), nullable=True)
    gender = Column(String(10), nullable=True)
    avatar_url = Column(String(500), nullable=True)
    emergency_contact_name = Column(String(150), nullable=True)
    emergency_contact_phone = Column(String(50), nullable=True)
    medical_clearance = Column(IntBool(), default=0, nullable=False)
    medical_notes = Column(Text, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(IsoDateTimeStr(), nullable=False)

    user = relationship("User", back_populates="client_profile")

class FamilyRelation(Base):
    __tablename__ = "family_relations"

    id = Column(Integer, primary_key=True, index=True)
    parent_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    child_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    relationship_type = Column(String(50), default="PARENT", nullable=False)
    can_manage_bookings = Column(IntBool(), default=1, nullable=False)
    can_manage_membership = Column(IntBool(), default=1, nullable=False)
    created_at = Column(IsoDateTimeStr(), nullable=False)

    parent = relationship("User", foreign_keys=[parent_user_id])
    child = relationship("User", foreign_keys=[child_user_id])


class FamilyLinkRequest(Base):
    """Запрос на связывание профилей: ребёнок должен подтвердить родителя."""

    __tablename__ = "family_link_requests"

    id = Column(Integer, primary_key=True, index=True)
    parent_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    child_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    relationship_type = Column(String(50), default="PARENT", nullable=False)
    status = Column(String(20), default="PENDING", nullable=False)  # PENDING / CONFIRMED / REJECTED
    created_at = Column(IsoDateTimeStr(), nullable=False)
    confirmed_at = Column(IsoDateTimeStr(), nullable=True)

    parent = relationship("User", foreign_keys=[parent_user_id])
    child = relationship("User", foreign_keys=[child_user_id])
