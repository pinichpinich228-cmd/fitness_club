from typing import Optional
from pydantic import BaseModel

class PaymentResponse(BaseModel):
    id: int
    order_number: str
    client_id: int
    client_name: Optional[str] = None
    membership_id: Optional[int] = None
    amount: float
    currency: str
    status: str
    payment_method: str
    external_transaction_id: Optional[str] = None
    created_at: str
    paid_at: Optional[str] = None

    class Config:
        from_attributes = True

class PaymentCreate(BaseModel):
    client_id: int
    membership_id: Optional[int] = None
    amount: float
    payment_method: str = "CARD_POS"
