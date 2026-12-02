from typing import List, Optional
from datetime import datetime, timedelta
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_password_hash
from app.models.users import User, ClientProfile, FamilyRelation
from app.models.memberships import Membership, MembershipTariff
from app.schemas.clients import ClientResponse, ClientCreate, ClientUpdate, FamilyMemberResponse
from app.schemas.memberships import MembershipResponse
from app.api.deps import get_current_user, require_roles

router = APIRouter(prefix="/clients", tags=["Клиенты и семейный доступ"])

@router.get("/", response_model=List[ClientResponse], summary="Список клиентов")
def list_clients(
    search: Optional[str] = Query(None, description="Поиск по ФИО, телефону или email"),
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN", "SALES_MANAGER", "ACCOUNTANT"))
):
    query = db.query(User).filter(User.role_id == 1)  # CLIENT
    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            (User.last_name.ilike(search_filter)) |
            (User.first_name.ilike(search_filter)) |
            (User.phone.ilike(search_filter)) |
            (User.email.ilike(search_filter))
        )
    users = query.order_by(User.id.desc()).offset(skip).limit(limit).all()

    today = datetime.now().date()
    result = []
    for u in users:
        age = None
        if u.client_profile and u.client_profile.birth_date:
            try:
                b_date = datetime.strptime(u.client_profile.birth_date, "%Y-%m-%d").date()
                age = (today - b_date).days // 365
            except Exception:
                pass

        active_mem = db.query(Membership).filter(
            Membership.client_id == u.id
        ).order_by(Membership.id.desc()).first()

        active_tariff_name = active_mem.tariff.name if (active_mem and active_mem.tariff) else None
        membership_status = active_mem.status if active_mem else None
        days_left = None
        membership_end_date = None
        if active_mem and active_mem.end_date:
            membership_end_date = active_mem.end_date
            try:
                e_date = datetime.strptime(active_mem.end_date, "%Y-%m-%d").date()
                days_left = (e_date - today).days
                if days_left < 0 and membership_status == "ACTIVE":
                    membership_status = "EXPIRED"
                    active_mem.status = "EXPIRED"
            except Exception:
                pass

        result.append({
            "id": u.id,
            "email": u.email,
            "phone": u.phone,
            "first_name": u.first_name,
            "last_name": u.last_name,
            "middle_name": u.middle_name,
            "is_active": u.is_active,
            "created_at": u.created_at,
            "age": age,
            "active_tariff_name": active_tariff_name,
            "membership_status": membership_status,
            "days_left": days_left,
            "membership_end_date": membership_end_date,
            "profile": u.client_profile
        })
    return result

@router.post("/", response_model=ClientResponse, summary="Регистрация нового клиента")
def create_client(
    payload: ClientCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN", "SALES_MANAGER"))
):
    clean_email = payload.email.strip()
    clean_phone = payload.phone.strip()

    existing_email = db.query(User).filter(User.email == clean_email).first()
    if existing_email:
        name_hint = f" ({existing_email.last_name} {existing_email.first_name})" if existing_email.first_name else ""
        raise HTTPException(status_code=400, detail=f"Клиент с email '{clean_email}' уже зарегистрирован в базе{name_hint}")

    existing_phone = db.query(User).filter(User.phone == clean_phone).first()
    if existing_phone:
        name_hint = f" ({existing_phone.last_name} {existing_phone.first_name})" if existing_phone.first_name else ""
        raise HTTPException(status_code=400, detail=f"Клиент с телефоном '{clean_phone}' уже зарегистрирован в базе{name_hint}")

    selected_tariff = None
    if payload.tariff_id and payload.home_club_id:
        selected_tariff = db.query(MembershipTariff).filter(MembershipTariff.id == payload.tariff_id).first()
        if selected_tariff and payload.birth_date:
            try:
                b_date = datetime.strptime(payload.birth_date, "%Y-%m-%d").date()
                today = datetime.now().date()
                calc_age = today.year - b_date.year - ((today.month, today.day) < (b_date.month, b_date.day))
                if calc_age < 18 and selected_tariff.is_children_only != 1:
                    raise HTTPException(status_code=400, detail="Клиенту младше 18 лет можно оформить только детский тариф")
                if calc_age >= 18 and selected_tariff.is_children_only == 1:
                    raise HTTPException(status_code=400, detail="Детский тариф предназначен только для клиентов младше 18 лет")
            except ValueError:
                pass

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    new_user = User(
        role_id=1,  # CLIENT
        email=clean_email,
        phone=clean_phone,
        password_hash=get_password_hash(payload.password),
        first_name=payload.first_name.strip(),
        last_name=payload.last_name.strip(),
        middle_name=payload.middle_name.strip() if payload.middle_name else None,
        is_active=1,
        created_at=now_str,
        updated_at=now_str
    )
    db.add(new_user)
    db.flush()

    profile = ClientProfile(
        user_id=new_user.id,
        birth_date=payload.birth_date,
        gender=payload.gender,
        emergency_contact_name=payload.emergency_contact_name,
        emergency_contact_phone=payload.emergency_contact_phone,
        medical_clearance=payload.medical_clearance,
        medical_notes=payload.medical_notes,
        notes=payload.notes,
        created_at=now_str
    )
    db.add(profile)
    db.commit()
    db.refresh(new_user)

    active_tariff_name = None
    membership_status = None
    days_left = None
    membership_end_date = None

    # Оформление абонемента при регистрации, если указан тариф
    if payload.tariff_id and payload.home_club_id:
        tariff = db.query(MembershipTariff).filter(MembershipTariff.id == payload.tariff_id).first()
        if tariff:
            try:
                s_date = datetime.strptime(payload.start_date, "%Y-%m-%d").date() if payload.start_date else datetime.now().date()
            except Exception:
                s_date = datetime.now().date()
            e_date = s_date + timedelta(days=tariff.duration_days)
            s_date_str = s_date.strftime("%Y-%m-%d")
            e_date_str = e_date.strftime("%Y-%m-%d")
            contract_num = f"PF-{datetime.now().strftime('%y%m')}-{uuid.uuid4().hex[:5].upper()}"

            new_mem = Membership(
                contract_number=contract_num,
                client_id=new_user.id,
                tariff_id=tariff.id,
                home_club_id=payload.home_club_id,
                start_date=s_date_str,
                end_date=e_date_str,
                original_end_date=e_date_str,
                status="ACTIVE",
                remaining_freeze_days=tariff.max_freeze_days if tariff.is_freeze_allowed else 0,
                total_frozen_days=0,
                purchased_at=now_str,
                created_at=now_str
            )
            db.add(new_mem)
            db.commit()
            active_tariff_name = tariff.name
            membership_status = "ACTIVE"
            membership_end_date = e_date_str
            days_left = (e_date - datetime.now().date()).days

    age = None
    if payload.birth_date:
        try:
            b_date = datetime.strptime(payload.birth_date, "%Y-%m-%d").date()
            age = (datetime.now().date() - b_date).days // 365
        except Exception:
            pass

    return {
        "id": new_user.id,
        "email": new_user.email,
        "phone": new_user.phone,
        "first_name": new_user.first_name,
        "last_name": new_user.last_name,
        "middle_name": new_user.middle_name,
        "is_active": new_user.is_active,
        "created_at": new_user.created_at,
        "age": age,
        "active_tariff_name": active_tariff_name,
        "membership_status": membership_status,
        "days_left": days_left,
        "membership_end_date": membership_end_date,
        "profile": profile
    }

@router.put("/{client_id}", response_model=ClientResponse, summary="Редактировать данные клиента")
def update_client(
    client_id: int,
    payload: ClientUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN", "SALES_MANAGER"))
):
    user = db.query(User).filter(User.id == client_id, User.role_id == 1).first()
    if not user:
        raise HTTPException(status_code=404, detail="Клиент не найден")

    # Проверка на конфликт email
    if payload.email and payload.email != user.email:
        conflict = db.query(User).filter(User.email == payload.email, User.id != client_id).first()
        if conflict:
            raise HTTPException(status_code=400, detail="Этот email уже используется другим клиентом")
        user.email = payload.email

    # Проверка на конфликт телефона
    if payload.phone and payload.phone != user.phone:
        conflict = db.query(User).filter(User.phone == payload.phone, User.id != client_id).first()
        if conflict:
            raise HTTPException(status_code=400, detail="Этот телефон уже используется другим клиентом")
        user.phone = payload.phone

    if payload.first_name is not None:
        user.first_name = payload.first_name
    if payload.last_name is not None:
        user.last_name = payload.last_name
    if payload.middle_name is not None:
        user.middle_name = payload.middle_name
    if payload.is_active is not None:
        user.is_active = payload.is_active

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    user.updated_at = now_str

    profile = user.client_profile
    if not profile:
        profile = ClientProfile(user_id=user.id, created_at=now_str)
        db.add(profile)

    if payload.birth_date is not None:
        profile.birth_date = payload.birth_date
    if payload.gender is not None:
        profile.gender = payload.gender
    if payload.emergency_contact_name is not None:
        profile.emergency_contact_name = payload.emergency_contact_name
    if payload.emergency_contact_phone is not None:
        profile.emergency_contact_phone = payload.emergency_contact_phone
    if payload.medical_clearance is not None:
        profile.medical_clearance = payload.medical_clearance
    if payload.medical_notes is not None:
        profile.medical_notes = payload.medical_notes
    if payload.notes is not None:
        profile.notes = payload.notes

    db.commit()
    db.refresh(user)
    db.refresh(profile)

    today = datetime.now().date()
    age = None
    if profile.birth_date:
        try:
            b_date = datetime.strptime(profile.birth_date, "%Y-%m-%d").date()
            age = (today - b_date).days // 365
        except Exception:
            pass

    active_mem = db.query(Membership).filter(
        Membership.client_id == user.id
    ).order_by(Membership.id.desc()).first()

    days_left = None
    membership_end_date = None
    membership_status = active_mem.status if active_mem else None
    if active_mem and active_mem.end_date:
        membership_end_date = active_mem.end_date
        try:
            e_date = datetime.strptime(active_mem.end_date, "%Y-%m-%d").date()
            days_left = (e_date - today).days
            if days_left < 0 and membership_status == "ACTIVE":
                membership_status = "EXPIRED"
                active_mem.status = "EXPIRED"
                db.commit()
        except Exception:
            pass

    return {
        "id": user.id,
        "email": user.email,
        "phone": user.phone,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "middle_name": user.middle_name,
        "is_active": user.is_active,
        "created_at": user.created_at,
        "age": age,
        "active_tariff_name": active_mem.tariff.name if (active_mem and active_mem.tariff) else None,
        "membership_status": membership_status,
        "days_left": days_left,
        "membership_end_date": membership_end_date,
        "profile": profile
    }

@router.get("/{client_id}/family", response_model=List[FamilyMemberResponse], summary="Связанные члены семьи (дети)")
def get_family_members(client_id: int, db: Session = Depends(get_db)):
    relations = db.query(FamilyRelation).filter(FamilyRelation.parent_user_id == client_id).all()
    res = []
    for rel in relations:
        child = rel.child
        res.append({
            "relation_id": rel.id,
            "child_id": rel.child_user_id,
            "child_name": child.full_name if child else "Ребенок",
            "relationship_type": rel.relationship_type,
            "can_manage_bookings": rel.can_manage_bookings,
            "can_manage_membership": rel.can_manage_membership
        })
    return res

@router.get("/{client_id}/memberships", response_model=List[MembershipResponse], summary="Абонементы конкретного клиента")
def get_client_memberships(client_id: int, db: Session = Depends(get_db)):
    memberships = db.query(Membership).filter(Membership.client_id == client_id).all()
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

@router.delete("/{client_id}", summary="Удалить клиента")
def delete_client(
    client_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN", "SALES_MANAGER"))
):
    user = db.query(User).filter(User.id == client_id, User.role_id == 1).first()
    if not user:
        raise HTTPException(status_code=404, detail="Клиент не найден")

    # Удаляем связанные записи профиля
    if user.client_profile:
        db.delete(user.client_profile)

    # Семейные связи и запросы
    from app.models.users import FamilyLinkRequest
    db.query(FamilyLinkRequest).filter(
        (FamilyLinkRequest.parent_user_id == client_id) | (FamilyLinkRequest.child_user_id == client_id)
    ).delete()
    db.query(FamilyRelation).filter(
        (FamilyRelation.parent_user_id == client_id) | (FamilyRelation.child_user_id == client_id)
    ).delete()

    # Абонементы
    for m in db.query(Membership).filter(Membership.client_id == client_id).all():
        db.delete(m)

    # Бронирования (с корректным уменьшением booked_count у сессий)
    from app.models.schedule import Booking, WorkoutSession
    client_bookings = db.query(Booking).filter(Booking.client_id == client_id).all()
    for b in client_bookings:
        if b.status == "CONFIRMED":
            sess = db.query(WorkoutSession).filter(WorkoutSession.id == b.session_id).first()
            if sess and sess.booked_count > 0:
                sess.booked_count -= 1
        db.delete(b)

    # Уведомления
    from app.models.cms import Notification
    db.query(Notification).filter(Notification.user_id == client_id).delete()

    # Платежи
    from app.models.payments import Payment
    db.query(Payment).filter(Payment.client_id == client_id).delete()

    db.delete(user)
    db.commit()

    return {"success": True, "message": f"Клиент #{client_id} успешно удален из базы"}
