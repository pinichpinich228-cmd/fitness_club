from typing import List, Optional
from pydantic import BaseModel

class FacilityResponse(BaseModel):
    id: int
    code: str
    name: str
    icon: Optional[str] = None
    description: Optional[str] = None

    class Config:
        from_attributes = True

class RoomResponse(BaseModel):
    id: int
    name: str
    capacity: int
    room_type: str
    is_active: int

    class Config:
        from_attributes = True

class ClubResponse(BaseModel):
    id: int
    city_id: int
    name: str
    slug: str
    address: str
    phone: str
    email: str
    opening_hours: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    description: Optional[str] = None
    main_photo_url: Optional[str] = None
    is_active: int
    rooms: Optional[List[RoomResponse]] = []

    class Config:
        from_attributes = True

class CityResponse(BaseModel):
    id: int
    name: str
    slug: str
    timezone: str
    is_active: int

    class Config:
        from_attributes = True
