from typing import Optional, List
from pydantic import BaseModel

class ClientProfileSchema(BaseModel):
    birth_date: Optional[str] = None
    gender: Optional[str] = None
    avatar_url: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    medical_clearance: int = 0
    medical_notes: Optional[str] = None
    notes: Optional[str] = None

    class Config:
        from_attributes = True

class ClientResponse(BaseModel):
    id: int
    email: str
    phone: str
    first_name: str
    last_name: str
    middle_name: Optional[str] = None
    is_active: int
    created_at: str
    age: Optional[int] = None
    active_tariff_name: Optional[str] = None
    membership_status: Optional[str] = None
    days_left: Optional[int] = None
    membership_end_date: Optional[str] = None
    profile: Optional[ClientProfileSchema] = None

    class Config:
        from_attributes = True

class ClientCreate(BaseModel):
    email: str
    phone: str
    password: str = "client123"
    first_name: str
    last_name: str
    middle_name: Optional[str] = None
    birth_date: Optional[str] = None
    gender: Optional[str] = "OTHER"
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    medical_clearance: int = 0
    medical_notes: Optional[str] = None
    notes: Optional[str] = None
    tariff_id: Optional[int] = None
    home_club_id: Optional[int] = None
    start_date: Optional[str] = None

class ClientUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    middle_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    birth_date: Optional[str] = None
    gender: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    medical_clearance: Optional[int] = None
    medical_notes: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[int] = None

class FamilyMemberResponse(BaseModel):
    relation_id: int
    child_id: int
    child_name: str
    relationship_type: str
    can_manage_bookings: int
    can_manage_membership: int
