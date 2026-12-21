from sqlalchemy import Column, Integer, String, Text, Float, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.db_types import IntBool, IsoDateTimeStr

class City(Base):
    __tablename__ = "cities"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    slug = Column(String(100), unique=True, nullable=False)
    timezone = Column(String(50), default="Europe/Moscow", nullable=False)
    is_active = Column(IntBool(), default=1, nullable=False)
    created_at = Column(IsoDateTimeStr(), nullable=False)

    clubs = relationship("Club", back_populates="city")

class Facility(Base):
    __tablename__ = "facilities"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(50), unique=True, nullable=False)
    name = Column(String(100), nullable=False)
    icon = Column(String(50), nullable=True)
    description = Column(Text, nullable=True)

class ClubFacility(Base):
    __tablename__ = "club_facilities"

    club_id = Column(Integer, ForeignKey("clubs.id", ondelete="CASCADE"), primary_key=True)
    facility_id = Column(Integer, ForeignKey("facilities.id", ondelete="RESTRICT"), primary_key=True)
    description_override = Column(Text, nullable=True)

    facility = relationship("Facility")

class Club(Base):
    __tablename__ = "clubs"

    id = Column(Integer, primary_key=True, index=True)
    city_id = Column(Integer, ForeignKey("cities.id", ondelete="RESTRICT"), nullable=False)
    name = Column(String(150), nullable=False)
    slug = Column(String(100), unique=True, nullable=False)
    address = Column(String(255), nullable=False)
    phone = Column(String(50), nullable=False)
    email = Column(String(100), nullable=False)
    opening_hours = Column(String(100), default="07:00 - 23:00", nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    description = Column(Text, nullable=True)
    main_photo_url = Column(String(500), nullable=True)
    is_active = Column(IntBool(), default=1, nullable=False)
    created_at = Column(IsoDateTimeStr(), nullable=False)
    updated_at = Column(IsoDateTimeStr(), nullable=False)

    city = relationship("City", back_populates="clubs")
    rooms = relationship("Room", back_populates="club")
    facilities = relationship("ClubFacility")

class Room(Base):
    __tablename__ = "rooms"

    id = Column(Integer, primary_key=True, index=True)
    club_id = Column(Integer, ForeignKey("clubs.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(100), nullable=False)
    capacity = Column(Integer, nullable=False)
    room_type = Column(String(50), default="GROUP_STUDIO", nullable=False)
    is_active = Column(IntBool(), default=1, nullable=False)

    club = relationship("Club", back_populates="rooms")
