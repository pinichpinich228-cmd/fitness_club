from typing import List, Optional
from datetime import datetime
import uuid
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.payments import Payment
from app.models.users import User
from app.schemas.payments import PaymentResponse, PaymentCreate
from app.api.deps import get_current_user, require_roles

router = APIRouter(prefix="/payments", tags=["Финансы и платежи"])

@router.get("/", response_model=List[PaymentResponse], summary="Журнал платежей")
def list_payments(
    status: Optional[str] = Query(None, description="Фильтр по статусу (SUCCESS, PENDING)"),
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN", "ACCOUNTANT"))
):
    query = db.query(Payment)
    if status:
        query = query.filter(Payment.status == status)

    payments = query.order_by(Payment.id.desc()).offset(skip).limit(limit).all()

    res = []
    for p in payments:
        res.append({
            "id": p.id,
            "order_number": p.order_number,
            "client_id": p.client_id,
            "client_name": p.client.full_name if p.client else None,
            "membership_id": p.membership_id,
            "amount": p.amount,
            "currency": p.currency,
            "status": p.status,
            "payment_method": p.payment_method,
            "external_transaction_id": p.external_transaction_id,
            "created_at": p.created_at,
            "paid_at": p.paid_at
        })
    return res

@router.post("/", response_model=PaymentResponse, summary="Регистрация платежа на кассе")
def create_payment(
    payload: PaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN", "SALES_MANAGER", "ACCOUNTANT"))
):
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    order_num = f"ORD-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

    payment = Payment(
        order_number=order_num,
        client_id=payload.client_id,
        membership_id=payload.membership_id,
        amount=payload.amount,
        currency="RUB",
        status="SUCCESS",
        payment_method=payload.payment_method,
        processed_by_user_id=current_user.id,
        created_at=now_str,
        paid_at=now_str
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)

    return {
        "id": payment.id,
        "order_number": payment.order_number,
        "client_id": payment.client_id,
        "client_name": payment.client.full_name if payment.client else None,
        "membership_id": payment.membership_id,
        "amount": payment.amount,
        "currency": payment.currency,
        "status": payment.status,
        "payment_method": payment.payment_method,
        "external_transaction_id": payment.external_transaction_id,
        "created_at": payment.created_at,
        "paid_at": payment.paid_at
    }
