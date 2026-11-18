from typing import Optional, List
from pydantic import BaseModel

class TariffResponse(BaseModel):
    id: int
    name: str
    code: str
    description: Optional[str] = None
    duration_days: int
    price: float
    is_multiclub: int
    access_start_time: str
    access_end_time: str
    is_freeze_allowed: int
    max_freeze_days: int
    min_freeze_duration: int
    is_children_only: int
    is_active: int

    class Config:
        from_attributes = True

class FreezeResponse(BaseModel):
    id: int
    membership_id: int
    start_date: str
    end_date: str
    duration_days: int
    reason: str
    status: str
    requested_at: str

    class Config:
        from_attributes = True

class FreezeRequest(BaseModel):
    start_date: str
    end_date: str
    reason: str

class MembershipResponse(BaseModel):
    id: int
    contract_number: str
    client_id: int
    client_name: Optional[str] = None
    tariff_id: int
    tariff_name: Optional[str] = None
    home_club_id: int
    home_club_name: Optional[str] = None
    start_date: str
    end_date: str
    original_end_date: str
    status: str
    remaining_freeze_days: int
    total_frozen_days: int
    purchased_at: str
    freezes: Optional[List[FreezeResponse]] = []

    class Config:
        from_attributes = True
