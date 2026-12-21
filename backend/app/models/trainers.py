from sqlalchemy import Column, Integer, String, Text, Float, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.db_types import IntBool

class TrainerSpecialization(Base):
    __tablename__ = "trainer_specializations"

    trainer_id = Column(Integer, ForeignKey("trainer_profiles.user_id", ondelete="CASCADE"), primary_key=True)
    specialization_id = Column(Integer, ForeignKey("specializations.id", ondelete="CASCADE"), primary_key=True)

class Specialization(Base):
    __tablename__ = "specializations"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    description = Column(Text, nullable=True)

class TrainerProfile(Base):
    __tablename__ = "trainer_profiles"

    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    home_club_id = Column(Integer, ForeignKey("clubs.id", ondelete="RESTRICT"), nullable=False)
    title = Column(String(100), nullable=False)
    bio = Column(Text, nullable=True)
    experience_years = Column(Integer, default=0, nullable=False)
    rating = Column(Float, default=5.0, nullable=False)
    avatar_url = Column(String(500), nullable=True)
    is_personal = Column(IntBool(), default=1, nullable=False)
    is_group = Column(IntBool(), default=1, nullable=False)
    is_active = Column(IntBool(), default=1, nullable=False)

    user = relationship("User", back_populates="trainer_profile")
    home_club = relationship("Club")
    specializations = relationship("Specialization", secondary="trainer_specializations")
