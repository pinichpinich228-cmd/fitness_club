from sqlalchemy import Column, Integer, String, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.db_types import IntBool, IsoDateTimeStr, PgEnumStr

class WorkoutCategory(Base):
    __tablename__ = "workout_categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    code = Column(String(50), unique=True, nullable=False)
    description = Column(Text, nullable=True)
    age_group = Column(PgEnumStr("age_group", "ALL", "ADULT", "TEEN", "CHILD"), default="ALL", nullable=False)
    min_age = Column(Integer, default=0)
    max_age = Column(Integer, default=120)
    required_fitness_level = Column(
        PgEnumStr("fitness_level", "ALL", "BEGINNER", "INTERMEDIATE", "ADVANCED"),
        default="ALL",
        nullable=False,
    )
    requires_medical_clearance = Column(IntBool(), default=0, nullable=False)

    workouts = relationship("Workout", back_populates="category")

class Workout(Base):
    __tablename__ = "workouts"

    id = Column(Integer, primary_key=True, index=True)
    category_id = Column(Integer, ForeignKey("workout_categories.id", ondelete="RESTRICT"), nullable=False)
    name = Column(String(150), nullable=False)
    description = Column(Text, nullable=True)
    duration_minutes = Column(Integer, default=55, nullable=False)
    intensity_level = Column(Integer, default=3, nullable=False)
    is_active = Column(IntBool(), default=1, nullable=False)

    category = relationship("WorkoutCategory", back_populates="workouts")
    sessions = relationship("WorkoutSession", back_populates="workout")

class WorkoutSession(Base):
    __tablename__ = "workout_sessions"

    id = Column(Integer, primary_key=True, index=True)
    club_id = Column(Integer, ForeignKey("clubs.id", ondelete="CASCADE"), nullable=False)
    room_id = Column(Integer, ForeignKey("rooms.id", ondelete="RESTRICT"), nullable=False)
    workout_id = Column(Integer, ForeignKey("workouts.id", ondelete="RESTRICT"), nullable=False)
    trainer_id = Column(Integer, ForeignKey("trainer_profiles.user_id", ondelete="RESTRICT"), nullable=False)
    start_time = Column(IsoDateTimeStr(), nullable=False)
    end_time = Column(IsoDateTimeStr(), nullable=False)
    capacity = Column(Integer, nullable=False)
    booked_count = Column(Integer, default=0, nullable=False)
    status = Column(
        PgEnumStr("workout_session_status", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"),
        default="SCHEDULED",
        nullable=False,
    )
    booking_open_before_hours = Column(Integer, default=168, nullable=False)
    booking_cancel_cutoff_hours = Column(Integer, default=2, nullable=False)
    cancellation_reason = Column(Text, nullable=True)
    created_at = Column(IsoDateTimeStr(), nullable=False)
    updated_at = Column(IsoDateTimeStr(), nullable=False)

    club = relationship("Club")
    room = relationship("Room")
    workout = relationship("Workout", back_populates="sessions")
    trainer = relationship("TrainerProfile")
    bookings = relationship("Booking", back_populates="session", cascade="all, delete-orphan")
    waitlists = relationship("Waitlist", back_populates="session", cascade="all, delete-orphan")

class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("workout_sessions.id", ondelete="CASCADE"), nullable=False)
    client_id = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    booked_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    status = Column(
        PgEnumStr("booking_status", "CONFIRMED", "CANCELLED", "ATTENDED", "NO_SHOW"),
        default="CONFIRMED",
        nullable=False,
    )
    booked_at = Column(IsoDateTimeStr(), nullable=False)
    cancelled_at = Column(IsoDateTimeStr(), nullable=True)
    cancellation_reason = Column(Text, nullable=True)

    session = relationship("WorkoutSession", back_populates="bookings")
    client = relationship("User", foreign_keys=[client_id], back_populates="bookings")
    booked_by = relationship("User", foreign_keys=[booked_by_user_id])

class Waitlist(Base):
    __tablename__ = "waitlists"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("workout_sessions.id", ondelete="CASCADE"), nullable=False)
    client_id = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    requested_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    queue_position = Column(Integer, nullable=False)
    status = Column(
        PgEnumStr("waitlist_status", "WAITING", "OFFERED", "CONVERTED", "EXPIRED", "CANCELLED"),
        default="WAITING",
        nullable=False,
    )
    offer_expires_at = Column(IsoDateTimeStr(), nullable=True)
    created_at = Column(IsoDateTimeStr(), nullable=False)
    updated_at = Column(IsoDateTimeStr(), nullable=False)

    session = relationship("WorkoutSession", back_populates="waitlists")
    client = relationship("User", foreign_keys=[client_id])

class PersonalTraining(Base):
    __tablename__ = "personal_trainings"

    id = Column(Integer, primary_key=True, index=True)
    client_id = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    trainer_id = Column(Integer, ForeignKey("trainer_profiles.user_id", ondelete="RESTRICT"), nullable=False)
    club_id = Column(Integer, ForeignKey("clubs.id", ondelete="RESTRICT"), nullable=False)
    room_id = Column(Integer, ForeignKey("rooms.id", ondelete="SET NULL"), nullable=True)
    requested_slot_start = Column(IsoDateTimeStr(), nullable=False)
    requested_slot_end = Column(IsoDateTimeStr(), nullable=False)
    status = Column(
        PgEnumStr("personal_session_status", "REQUESTED", "CONFIRMED", "REJECTED", "COMPLETED", "CANCELLED"),
        default="REQUESTED",
        nullable=False,
    )
    notes = Column(Text, nullable=True)
    created_at = Column(IsoDateTimeStr(), nullable=False)
    updated_at = Column(IsoDateTimeStr(), nullable=False)

    client = relationship("User", foreign_keys=[client_id])
    trainer = relationship("TrainerProfile")
    club = relationship("Club")
    room = relationship("Room")
