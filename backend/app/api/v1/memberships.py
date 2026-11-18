from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.memberships import Membership, MembershipTariff
from app.models.users import User
from app.schemas.memberships import MembershipResponse, TariffResponse, FreezeRequest
from app.services.freeze_service import apply_freeze
from app.api.deps import get_current_user, require_roles

router = APIRouter(prefix="/memberships", tags=["Абонементы, тарифы и заморозки"])

@router.get("/", response_model=List[MembershipResponse], summary="Список всех абонементов сети")
def list_memberships(
    status: Optional[str] = Query(None, description="Фильтр по статусу (ACTIVE, FROZEN, EXPIRED)"),
    club_id: Optional[int] = Query(None, description="Фильтр по домашнему клубу"),
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db)
):
    query = db.query(Membership)
    if status:
        query = query.filter(Membership.status == status)
    if club_id:
        query = query.filter(Membership.home_club_id == club_id)

    memberships = query.order_by(Membership.id.desc()).offset(skip).limit(limit).all()

    res = []
    for m in memberships:
        res.append({
            "id": m.id,
            "contract_number": m.contract_number,
            "client_id": m.client_id,
            "client_name": m.client.full_name if m.client else None,
            "tariff_id": m.tariff_id,
            "tariff_name": m.tariff.name if m.tariff else None,
            "home_club_id": m.home_club_id,
            "home_club_name": m.home_club.name if m.home_club else None,
            "start_date": m.start_date,
            "end_date": m.end_date,
            "original_end_date": m.original_end_date,
            "status": m.status,
            "remaining_freeze_days": m.remaining_freeze_days,
            "total_frozen_days": m.total_frozen_days,
            "purchased_at": m.purchased_at,
            "freezes": m.freezes
        })
    return res

@router.get("/tariffs", response_model=List[TariffResponse], summary="Справочник тарифов членства")
def list_tariffs(db: Session = Depends(get_db)):
    return db.query(MembershipTariff).filter(MembershipTariff.is_active == 1).all()

@router.post("/{membership_id}/freeze", summary="Оформить заморозку абонемента")
def freeze_membership(
    membership_id: int,
    payload: FreezeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Применяем бизнес-правила заморозки
    result = apply_freeze(
        db=db,
        membership_id=membership_id,
        start_date_str=payload.start_date,
        end_date_str=payload.end_date,
        reason=payload.reason,
        approved_by_user_id=current_user.id
    )
    return result
