from typing import List, Optional
from datetime import datetime, timedelta
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.memberships import Membership, MembershipTariff
from app.models.payments import Payment
from app.models.cms import Notification
from app.models.users import User
from app.schemas.memberships import (
    MembershipResponse,
    MembershipCreateRequest,
    MembershipApproveRequest,
    TariffResponse,
    TariffCreate,
    TariffUpdate,
    FreezeRequest,
    MembershipRenewRequest,
    MembershipRenewResponse,
)
from app.services.freeze_service import apply_freeze, unfreeze_membership
from app.api.deps import get_current_user, require_roles

router = APIRouter(prefix="/memberships", tags=["Абонементы, тарифы и заморозки"])


def validate_client_tariff_age(client: User, tariff: MembershipTariff) -> None:
    """Детские тарифы доступны только детям (< 18 лет), взрослые — только совершеннолетним."""
    b_str = client.client_profile.birth_date if client.client_profile else None
    if not b_str:
        return
    try:
        b_date = datetime.strptime(b_str, "%Y-%m-%d").date()
        today = datetime.now().date()
        age = today.year - b_date.year - ((today.month, today.day) < (b_date.month, b_date.day))
    except Exception:
        return

    if age < 18 and tariff.is_children_only != 1:
        raise HTTPException(
            status_code=400,
            detail="Клиенту младше 18 лет можно оформить только детский тариф",
        )
    if age >= 18 and tariff.is_children_only == 1:
        raise HTTPException(
            status_code=400,
            detail="Детский тариф предназначен только для клиентов младше 18 лет",
        )

@router.get("/", response_model=List[MembershipResponse], summary="Список всех абонементов сети")
def list_memberships(
    status: Optional[str] = Query(None, description="Фильтр по статусу (PENDING, ACTIVE, FROZEN, EXPIRED, TERMINATED)"),
    club_id: Optional[int] = Query(None, description="Фильтр по домашнему клубу"),
    skip: int = 0,
    limit: int = 200,
    db: Session = Depends(get_db)
):
    query = db.query(Membership)
    if status:
        query = query.filter(Membership.status == status)
    if club_id:
        query = query.filter(Membership.home_club_id == club_id)

    memberships = query.order_by(Membership.id.desc()).offset(skip).limit(limit).all()
    today = datetime.now().date()
    res = []
    has_status_updates = False
    for m in memberships:
        days_left = None
        cur_status = m.status
        if m.end_date:
            try:
                e_date = datetime.strptime(m.end_date, "%Y-%m-%d").date()
                days_left = (e_date - today).days
                if days_left < 0 and cur_status == "ACTIVE":
                    cur_status = "EXPIRED"
                    m.status = "EXPIRED"
                    has_status_updates = True
            except Exception:
                pass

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
            "status": cur_status,
            "days_left": days_left,
            "remaining_freeze_days": m.remaining_freeze_days,
            "total_frozen_days": m.total_frozen_days,
            "purchased_at": m.purchased_at,
            "freezes": m.freezes
        })
    if has_status_updates:
        db.commit()
    return res

@router.post("/", response_model=MembershipResponse, summary="Оформить новый абонемент клиенту")
def create_membership(
    payload: MembershipCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    client = db.query(User).filter(User.id == payload.client_id).first()
    if not client:
        raise HTTPException(status_code=404, detail="Клиент не найден")

    tariff = db.query(MembershipTariff).filter(MembershipTariff.id == payload.tariff_id).first()
    if not tariff:
        raise HTTPException(status_code=404, detail="Тариф не найден")

    validate_client_tariff_age(client, tariff)

    now = datetime.now()
    now_str = now.strftime("%Y-%m-%d %H:%M:%S")

    try:
        s_date = datetime.strptime(payload.start_date, "%Y-%m-%d").date() if payload.start_date else now.date()
    except Exception:
        s_date = now.date()

    duration = payload.duration_days if payload.duration_days and payload.duration_days > 0 else tariff.duration_days
    e_date = s_date + timedelta(days=duration)
    s_date_str = s_date.strftime("%Y-%m-%d")
    e_date_str = e_date.strftime("%Y-%m-%d")
    contract_num = f"PF-{now.strftime('%y%m')}-{uuid.uuid4().hex[:5].upper()}"

    new_mem = Membership(
        contract_number=contract_num,
        client_id=client.id,
        tariff_id=tariff.id,
        home_club_id=payload.home_club_id,
        start_date=s_date_str,
        end_date=e_date_str,
        original_end_date=e_date_str,
        status="ACTIVE",
        remaining_freeze_days=tariff.max_freeze_days if tariff.is_freeze_allowed else 0,
        total_frozen_days=0,
        purchased_at=now_str,
        created_by_user_id=current_user.id,
    )
    db.add(new_mem)
    db.flush()

    # Регистрация оплаты
    order_num = f"ORD-{now.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    payment = Payment(
        order_number=order_num,
        client_id=client.id,
        membership_id=new_mem.id,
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
    db.refresh(new_mem)

    today = now.date()
    days_left = (e_date - today).days

    club_name = new_mem.home_club.name if new_mem.home_club else None
    client_name = f"{client.last_name} {client.first_name}"

    return {
        "id": new_mem.id,
        "contract_number": new_mem.contract_number,
        "client_id": new_mem.client_id,
        "client_name": client_name,
        "tariff_id": new_mem.tariff_id,
        "tariff_name": tariff.name,
        "home_club_id": new_mem.home_club_id,
        "home_club_name": club_name,
        "start_date": new_mem.start_date,
        "end_date": new_mem.end_date,
        "original_end_date": new_mem.original_end_date,
        "status": new_mem.status,
        "days_left": days_left,
        "remaining_freeze_days": new_mem.remaining_freeze_days,
        "total_frozen_days": new_mem.total_frozen_days,
        "purchased_at": new_mem.purchased_at,
        "freezes": []
    }

@router.get("/tariffs", response_model=List[TariffResponse], summary="Справочник тарифов членства")
def list_tariffs(db: Session = Depends(get_db)):
    return db.query(MembershipTariff).filter(MembershipTariff.is_active == 1).all()

@router.post("/tariffs", response_model=TariffResponse, summary="Создать новый тариф членства (только админ сети)")
def create_tariff(
    payload: TariffCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN"))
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

@router.put("/tariffs/{tariff_id}", response_model=TariffResponse, summary="Редактировать тариф членства (только админ сети)")
def update_tariff(
    tariff_id: int,
    payload: TariffUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN"))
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


@router.delete("/tariffs/{tariff_id}", summary="Удалить (архивировать) тариф членства (только админ сети)")
def delete_tariff(
    tariff_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN")),
):
    tariff = db.query(MembershipTariff).filter(MembershipTariff.id == tariff_id, MembershipTariff.is_active == 1).first()
    if not tariff:
        raise HTTPException(status_code=404, detail="Тариф не найден")

    tariff.is_active = 0
    db.commit()
    return {"success": True, "message": f"Тариф «{tariff.name}» удалён", "tariff_id": tariff.id}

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

@router.post("/{membership_id}/renew", response_model=MembershipRenewResponse, summary="Продление абонемента с регистрацией оплаты")
def renew_membership_endpoint(
    membership_id: int,
    payload: MembershipRenewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN", "SALES_MANAGER"))
):
    mem = db.query(Membership).filter(Membership.id == membership_id).first()
    if not mem:
        raise HTTPException(status_code=404, detail="Абонемент не найден")

    now = datetime.now()
    now_str = now.strftime("%Y-%m-%d %H:%M:%S")
    today = now.date()

    previous_end_date = mem.end_date
    try:
        curr_end = datetime.strptime(mem.end_date, "%Y-%m-%d").date()
    except Exception:
        curr_end = today

    # Если абонемент еще действует, продлеваем от даты его окончания.
    # Если уже истек, продлеваем от сегодняшнего дня.
    base_date = curr_end if curr_end >= today else today
    new_end = base_date + timedelta(days=payload.duration_days)
    new_end_str = new_end.strftime("%Y-%m-%d")

    # Смена тарифа при продлении (если выбран другой тариф)
    if payload.tariff_id and payload.tariff_id != mem.tariff_id:
        new_tariff = db.query(MembershipTariff).filter(MembershipTariff.id == payload.tariff_id).first()
        if new_tariff:
            if mem.client:
                validate_client_tariff_age(mem.client, new_tariff)
            mem.tariff_id = new_tariff.id
            if new_tariff.is_freeze_allowed:
                mem.remaining_freeze_days += new_tariff.max_freeze_days

    mem.end_date = new_end_str
    mem.original_end_date = new_end_str
    if mem.status == "EXPIRED":
        mem.status = "ACTIVE"

    # Регистрация оплаты в кассе
    order_num = f"REN-{now.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
    payment = Payment(
        order_number=order_num,
        client_id=mem.client_id,
        membership_id=mem.id,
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
    db.refresh(mem)
    db.refresh(payment)

    return {
        "success": True,
        "message": f"Абонемент успешно продлен на {payload.duration_days} дн. до {new_end_str}",
        "membership_id": mem.id,
        "contract_number": mem.contract_number,
        "previous_end_date": previous_end_date,
        "new_end_date": new_end_str,
        "payment_id": payment.id,
        "order_number": payment.order_number,
        "amount": payment.amount
    }


@router.post("/{membership_id}/approve", summary="Одобрить и активировать заявку на абонемент (можно без оплаты)")
def approve_membership_request(
    membership_id: int,
    payload: MembershipApproveRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN", "SALES_MANAGER")),
):
    mem = db.query(Membership).filter(Membership.id == membership_id).first()
    if not mem:
        raise HTTPException(status_code=404, detail="Заявка или абонемент не найдены")
    if mem.status != "PENDING":
        raise HTTPException(status_code=400, detail=f"Подтвердить можно только заявку со статусом PENDING (сейчас: {mem.status})")

    if mem.client and mem.tariff:
        validate_client_tariff_age(mem.client, mem.tariff)

    now = datetime.now()
    now_str = now.strftime("%Y-%m-%d %H:%M:%S")
    today = now.date()

    duration_days = payload.duration_days
    if not duration_days or duration_days <= 0:
        try:
            s_d = datetime.strptime(mem.start_date, "%Y-%m-%d").date()
            e_d = datetime.strptime(mem.end_date, "%Y-%m-%d").date()
            duration_days = max(1, (e_d - s_d).days)
        except Exception:
            duration_days = mem.tariff.duration_days if mem.tariff and mem.tariff.duration_days else 30

    new_start_str = today.strftime("%Y-%m-%d")
    new_end_str = (today + timedelta(days=duration_days)).strftime("%Y-%m-%d")

    mem.start_date = new_start_str
    mem.end_date = new_end_str
    mem.original_end_date = new_end_str
    mem.status = "ACTIVE"
    mem.purchased_at = now_str
    if mem.contract_number.startswith("REQ-"):
        mem.contract_number = f"DOG-{mem.contract_number[4:]}"

    payment_id = None
    order_number = None
    if payload.with_payment and payload.amount > 0:
        order_number = f"PAY-{now.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
        payment = Payment(
            order_number=order_number,
            client_id=mem.client_id,
            membership_id=mem.id,
            amount=payload.amount,
            currency="RUB",
            status="SUCCESS",
            payment_method=payload.payment_method or "CASH",
            processed_by_user_id=current_user.id,
            created_at=now_str,
            paid_at=now_str,
        )
        db.add(payment)
        db.flush()
        payment_id = payment.id

    tariff_name = mem.tariff.name if mem.tariff else "Абонемент"
    db.add(
        Notification(
            user_id=mem.client_id,
            notification_type="SYSTEM",
            title="Абонемент активирован",
            message=f"Ваша заявка на тариф «{tariff_name}» одобрена! Договор {mem.contract_number} действует до {new_end_str}.",
            is_read=0,
            created_at=now_str,
        )
    )

    db.commit()
    db.refresh(mem)

    return {
        "success": True,
        "message": f"Заявка одобрена. Абонемент {mem.contract_number} активен до {new_end_str}",
        "membership_id": mem.id,
        "contract_number": mem.contract_number,
        "status": mem.status,
        "payment_id": payment_id,
        "order_number": order_number,
    }


@router.post("/{membership_id}/reject", summary="Отклонить заявку на абонемент")
def reject_membership_request(
    membership_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN", "SALES_MANAGER")),
):
    mem = db.query(Membership).filter(Membership.id == membership_id).first()
    if not mem:
        raise HTTPException(status_code=404, detail="Заявка не найдена")
    if mem.status != "PENDING":
        raise HTTPException(status_code=400, detail=f"Отклонить можно только заявку со статусом PENDING (сейчас: {mem.status})")

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    mem.status = "TERMINATED"

    tariff_name = mem.tariff.name if mem.tariff else "Абонемент"
    db.add(
        Notification(
            user_id=mem.client_id,
            notification_type="SYSTEM",
            title="Заявка на абонемент отклонена",
            message=f"Заявка {mem.contract_number} на тариф «{tariff_name}» была отклонена администратором.",
            is_read=0,
            created_at=now_str,
        )
    )

    db.commit()
    return {
        "success": True,
        "message": f"Заявка {mem.contract_number} отклонена",
        "membership_id": mem.id,
        "status": mem.status,
    }

