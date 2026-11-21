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

class ClubCreate(BaseModel):
    city_id: int
    name: str
    slug: Optional[str] = None
    address: str
    phone: str
    email: str
    opening_hours: str = "07:00 - 23:00"
    description: Optional[str] = None
    main_photo_url: Optional[str] = None

class ClubUpdate(BaseModel):
    city_id: Optional[int] = None
    name: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    opening_hours: Optional[str] = None
    description: Optional[str] = None
    main_photo_url: Optional[str] = None
    is_active: Optional[int] = None

class CityResponse(BaseModel):
    id: int
    name: str
    slug: str
    timezone: str
    is_active: int

    class Config:
        from_attributes = True
