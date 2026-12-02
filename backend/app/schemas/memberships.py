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

class TariffCreate(BaseModel):
    name: str
    code: str
    description: Optional[str] = None
    duration_days: int = 365
    price: float
    is_multiclub: int = 0
    access_start_time: str = "07:00:00"
    access_end_time: str = "23:00:00"
    is_freeze_allowed: int = 1
    max_freeze_days: int = 30
    min_freeze_duration: int = 7
    is_children_only: int = 0

class TariffUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    duration_days: Optional[int] = None
    price: Optional[float] = None
    is_multiclub: Optional[int] = None
    access_start_time: Optional[str] = None
    access_end_time: Optional[str] = None
    is_freeze_allowed: Optional[int] = None
    max_freeze_days: Optional[int] = None
    min_freeze_duration: Optional[int] = None
    is_children_only: Optional[int] = None
    is_active: Optional[int] = None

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

class MembershipCreateRequest(BaseModel):
    client_id: int
    tariff_id: int
    home_club_id: int
    start_date: Optional[str] = None
    duration_days: int = 365
    amount: float
    payment_method: str = "CARD_POS"

class MembershipRenewRequest(BaseModel):
    tariff_id: Optional[int] = None
    duration_days: int
    amount: float
    payment_method: str = "CARD_POS"

class MembershipRenewResponse(BaseModel):
    success: bool
    message: str
    membership_id: int
    contract_number: str
    previous_end_date: str
    new_end_date: str
    payment_id: int
    order_number: str
    amount: float

class MembershipApproveRequest(BaseModel):
    with_payment: bool = False
    duration_days: Optional[int] = None
    amount: float = 0.0
    payment_method: str = "CASH"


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
    days_left: Optional[int] = None
    remaining_freeze_days: int
    total_frozen_days: int
    purchased_at: str
    freezes: Optional[List[FreezeResponse]] = []

    class Config:
        from_attributes = True
