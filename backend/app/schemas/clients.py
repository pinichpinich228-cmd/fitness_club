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

class FamilyMemberResponse(BaseModel):
    relation_id: int
    child_id: int
    child_name: str
    relationship_type: str
    can_manage_bookings: int
    can_manage_membership: int
