from typing import Optional, List
from pydantic import BaseModel

class SpecializationResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None

    class Config:
        from_attributes = True

class TrainerResponse(BaseModel):
    user_id: int
    full_name: str
    email: str
    phone: str
    home_club_id: int
    home_club_name: Optional[str] = None
    title: str
    bio: Optional[str] = None
    experience_years: int
    rating: float
    avatar_url: Optional[str] = None
    is_personal: int
    is_group: int
    is_active: int
    specializations: List[SpecializationResponse] = []

    class Config:
        from_attributes = True

class TrainerCreate(BaseModel):
    email: str
    phone: str
    password: str = "trainer123"
    first_name: str
    last_name: str
    middle_name: Optional[str] = None
    home_club_id: int
    title: str = "Инструктор"
    bio: Optional[str] = None
    experience_years: int = 1
    is_personal: int = 1
    is_group: int = 1
    specialization_ids: List[int] = []

class TrainerUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    middle_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    home_club_id: Optional[int] = None
    title: Optional[str] = None
    bio: Optional[str] = None
    experience_years: Optional[int] = None
    rating: Optional[float] = None
    is_personal: Optional[int] = None
    is_group: Optional[int] = None
    is_active: Optional[int] = None
    specialization_ids: Optional[List[int]] = None
