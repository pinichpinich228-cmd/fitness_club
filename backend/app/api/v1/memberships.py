from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.memberships import Membership, MembershipTariff
from app.models.users import User
from app.schemas.memberships import MembershipResponse, TariffResponse, TariffCreate, TariffUpdate, FreezeRequest
from app.services.freeze_service import apply_freeze, unfreeze_membership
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

@router.post("/tariffs", response_model=TariffResponse, summary="Создать новый тариф членства")
def create_tariff(
    payload: TariffCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "SALES_MANAGER"))
):
    existing = db.query(MembershipTariff).filter(MembershipTariff.code == payload.code).first()
    if existing:
        raise HTTPException(status_code=400, detail="Тариф с таким кодом уже существует")

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    tariff = MembershipTariff(
        name=payload.name,
        code=payload.code,
        description=payload.description,
        duration_days=payload.duration_days,
        price=payload.price,
        is_multiclub=payload.is_multiclub,
        access_start_time=payload.access_start_time,
        access_end_time=payload.access_end_time,
        is_freeze_allowed=payload.is_freeze_allowed,
        max_freeze_days=payload.max_freeze_days,
        min_freeze_duration=payload.min_freeze_duration,
        is_children_only=payload.is_children_only,
        is_active=1,
        created_at=now_str
    )
    db.add(tariff)
    db.commit()
    db.refresh(tariff)
    return tariff

@router.put("/tariffs/{tariff_id}", response_model=TariffResponse, summary="Редактировать тариф членства")
def update_tariff(
    tariff_id: int,
    payload: TariffUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "SALES_MANAGER"))
):
    tariff = db.query(MembershipTariff).filter(MembershipTariff.id == tariff_id).first()
    if not tariff:
        raise HTTPException(status_code=404, detail="Тариф не найден")

    if payload.name is not None:
        tariff.name = payload.name
    if payload.description is not None:
        tariff.description = payload.description
    if payload.duration_days is not None:
        tariff.duration_days = payload.duration_days
    if payload.price is not None:
        tariff.price = payload.price
    if payload.is_multiclub is not None:
        tariff.is_multiclub = payload.is_multiclub
    if payload.access_start_time is not None:
        tariff.access_start_time = payload.access_start_time
    if payload.access_end_time is not None:
        tariff.access_end_time = payload.access_end_time
    if payload.is_freeze_allowed is not None:
        tariff.is_freeze_allowed = payload.is_freeze_allowed
    if payload.max_freeze_days is not None:
        tariff.max_freeze_days = payload.max_freeze_days
    if payload.min_freeze_duration is not None:
        tariff.min_freeze_duration = payload.min_freeze_duration
    if payload.is_children_only is not None:
        tariff.is_children_only = payload.is_children_only
    if payload.is_active is not None:
        tariff.is_active = payload.is_active

    db.commit()
    db.refresh(tariff)
    return tariff

@router.post("/{membership_id}/freeze", summary="Оформить заморозку абонемента")
def freeze_membership_endpoint(
    membership_id: int,
    payload: FreezeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return apply_freeze(
        db=db,
        membership_id=membership_id,
        start_date_str=payload.start_date,
        end_date_str=payload.end_date,
        reason=payload.reason,
        approved_by_user_id=current_user.id
    )

@router.post("/{membership_id}/unfreeze", summary="Разморозить абонемент")
def unfreeze_membership_endpoint(
    membership_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return unfreeze_membership(
        db=db,
        membership_id=membership_id,
        user_id=current_user.id
    )

