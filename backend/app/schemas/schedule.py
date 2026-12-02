from typing import Optional, List
from pydantic import BaseModel

class WorkoutResponse(BaseModel):
    id: int
    category_id: Optional[int] = None
    name: str
    description: Optional[str] = None
    duration_minutes: int
    intensity_level: int

    class Config:
        from_attributes = True

class WorkoutCreate(BaseModel):
    category_id: int = 1
    name: str
    description: Optional[str] = None
    duration_minutes: int = 55
    intensity_level: int = 3

class SessionCreate(BaseModel):
    club_id: int
    room_id: int
    workout_id: int
    trainer_id: int
    start_time: str
    end_time: str
    capacity: Optional[int] = None


class SessionCancelRequest(BaseModel):
    reason: Optional[str] = "Отменено администратором клуба"


class SessionRescheduleRequest(BaseModel):
    start_time: str
    end_time: str
    room_id: Optional[int] = None
    trainer_id: Optional[int] = None
    reason: Optional[str] = None

class SessionResponse(BaseModel):
    id: int
    club_id: int
    club_name: Optional[str] = None
    room_id: int
    room_name: Optional[str] = None
    workout_id: int
    workout_name: Optional[str] = None
    trainer_id: int
    trainer_name: Optional[str] = None
    start_time: str
    end_time: str
    capacity: int
    booked_count: int
    available_spots: int
    status: str
    waitlist_count: Optional[int] = 0
    is_child: bool = False

    class Config:
        from_attributes = True

class BookingCreate(BaseModel):
    session_id: int
    client_id: Optional[int] = None  # Если админ записывает клиента, либо если родитель записывает ребенка

class BookingResponse(BaseModel):
    id: int
    session_id: int
    client_id: int
    client_name: Optional[str] = None
    workout_name: Optional[str] = None
    start_time: Optional[str] = None
    status: str
    booked_at: str

    class Config:
        from_attributes = True

class WaitlistResponse(BaseModel):
    id: int
    session_id: int
    client_id: int
    client_name: Optional[str] = None
    queue_position: int
    status: str
    offer_expires_at: Optional[str] = None
    created_at: str

    class Config:
        from_attributes = True
