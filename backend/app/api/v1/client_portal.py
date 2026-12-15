from datetime import datetime, timedelta
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.v1.memberships import validate_client_tariff_age
from app.api.v1.schedule import build_sessions_payload
from app.core.database import get_db
from app.core.security import create_access_token, get_password_hash
from app.models.clubs import Club, ClubFacility
from app.models.cms import Notification
from app.models.memberships import Membership, MembershipTariff
from app.models.roles import Role
from app.models.schedule import Booking, Waitlist
from app.models.users import ClientProfile, FamilyLinkRequest, FamilyRelation, User
from app.schemas.client_portal import (
    ClientMembershipRequestCreate,
    ClientProfileUpdate,
    ClientRegisterRequest,
    ClientRegisterResponse,
    FamilyLinkRequestCreate,
)
from app.schemas.schedule import SessionResponse
from app.services.booking_service import cancel_booking

router = APIRouter(prefix="/client-portal", tags=["Клиентский портал"])


def _ensure_client_user(user: User) -> None:
    role_code = user.role.code if user.role else ""
    if role_code != "CLIENT":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Доступно только клиентским аккаунтам",
        )


def _family_client_ids(user: User, db: Session) -> List[int]:
    child_ids = [
        row[0]
        for row in db.query(FamilyRelation.child_user_id)
        .filter(FamilyRelation.parent_user_id == user.id)
        .all()
    ]
    return [user.id] + child_ids


def _membership_club_ids(user: User, db: Session) -> List[int]:
    """Клубы абонементов клиента и его детей (кроме расторгнутых)."""
    client_ids = _family_client_ids(user, db)
    rows = db.query(Membership.home_club_id).filter(
        Membership.client_id.in_(client_ids),
        Membership.status.in_(["PENDING", "ACTIVE", "FROZEN", "EXPIRED"]),
    ).distinct().all()
    return [row[0] for row in rows if row[0] is not None]


def _link_request_payload(request: FamilyLinkRequest) -> dict:
    return {
        "id": request.id,
        "parent_id": request.parent_user_id,
        "parent_name": request.parent.full_name if request.parent else "Родитель",
        "child_id": request.child_user_id,
        "child_name": request.child.full_name if request.child else "Ребёнок",
        "relationship_type": request.relationship_type,
        "status": request.status,
        "created_at": request.created_at,
        "confirmed_at": request.confirmed_at,
    }


def _profile_payload(user: User) -> dict:
    profile = user.client_profile
    return {
        "id": user.id,
        "email": user.email,
        "phone": user.phone,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "middle_name": user.middle_name,
        "role_code": user.role.code if user.role else "CLIENT",
        "created_at": user.created_at,
        "profile": {
            "birth_date": profile.birth_date if profile else None,
            "gender": profile.gender if profile else None,
            "avatar_url": profile.avatar_url if profile else None,
            "emergency_contact_name": profile.emergency_contact_name if profile else None,
            "emergency_contact_phone": profile.emergency_contact_phone if profile else None,
            "medical_clearance": profile.medical_clearance if profile else 0,
            "medical_notes": profile.medical_notes if profile else None,
        },
    }


@router.post("/register", response_model=ClientRegisterResponse, summary="Самостоятельная регистрация клиента")
def register_client(payload: ClientRegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(
        (User.email == payload.email) | (User.phone == payload.phone)
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Пользователь с таким email или телефоном уже существует",
        )

    role = db.query(Role).filter(Role.code == "CLIENT").first()
    if not role:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Роль CLIENT не найдена в базе данных",
        )

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    new_user = User(
        role_id=role.id,
        email=payload.email,
        phone=payload.phone,
        password_hash=get_password_hash(payload.password),
        first_name=payload.first_name.strip(),
        last_name=payload.last_name.strip(),
        middle_name=payload.middle_name.strip() if payload.middle_name else None,
        is_active=1,
        created_at=now_str,
        updated_at=now_str,
    )
    db.add(new_user)
    db.flush()

    db.add(
        ClientProfile(
            user_id=new_user.id,
            birth_date=payload.birth_date,
            gender=payload.gender,
            emergency_contact_name=payload.emergency_contact_name,
            emergency_contact_phone=payload.emergency_contact_phone,
            medical_clearance=0,
            created_at=now_str,
        )
    )
    db.commit()
    db.refresh(new_user)

    token = create_access_token(subject=new_user.id, role="CLIENT")
    return {
        "access_token": token,
        "token_type": "bearer",
        "role": "CLIENT",
        "user_id": new_user.id,
        "name": f"{new_user.first_name} {new_user.last_name}",
        "email": new_user.email,
        "phone": new_user.phone,
    }


@router.get("/clubs", summary="Каталог клубов с инфраструктурой")
def list_client_clubs(
    city_id: Optional[int] = Query(None),
    facility_id: Optional[int] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(Club).filter(Club.is_active == 1)
    if city_id:
        query = query.filter(Club.city_id == city_id)
    if facility_id:
        query = query.join(ClubFacility).filter(ClubFacility.facility_id == facility_id)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter((Club.name.ilike(pattern)) | (Club.address.ilike(pattern)))

    clubs = query.order_by(Club.id.asc()).all()
    return [
        {
            "id": club.id,
            "name": club.name,
            "city_name": club.city.name if club.city else None,
            "address": club.address,
            "phone": club.phone,
            "email": club.email,
            "opening_hours": club.opening_hours,
            "description": club.description,
            "main_photo_url": club.main_photo_url,
            "facilities": [
                {
                    "id": link.facility.id,
                    "name": link.facility.name,
                    "icon": link.facility.icon,
                }
                for link in club.facilities
                if link.facility
            ],
            "rooms": [
                {"id": room.id, "name": room.name, "capacity": room.capacity}
                for room in club.rooms
                if room.is_active == 1
            ],
        }
        for club in clubs
    ]


@router.get("/sessions", response_model=List[SessionResponse], summary="Расписание тренировок клуба абонемента")
def list_client_sessions(
    club_id: Optional[int] = Query(None, description="Фильтр по клубу"),
    date: Optional[str] = Query(None, description="Фильтр по дате (YYYY-MM-DD)"),
    trainer_id: Optional[int] = Query(None, description="Фильтр по тренеру"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Клиент видит тренировки только клуба(ов) своего абонемента.

    Если абонемента нет, доступно общее расписание — как гостю.
    """
    _ensure_client_user(current_user)
    allowed_club_ids = _membership_club_ids(current_user, db)
    return build_sessions_payload(
        db,
        club_id=club_id,
        date=date,
        trainer_id=trainer_id,
        allowed_club_ids=allowed_club_ids or None,
    )


@router.get("/me", summary="Профиль текущего клиента")
def get_my_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)
    return _profile_payload(current_user)


@router.put("/me", summary="Обновить профиль клиента")
def update_my_profile(
    payload: ClientProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)

    # Клиенту разрешено редактировать только ФИО. Остальные поля меняет администратор клуба.
    for field in ("first_name", "last_name", "middle_name"):
        value = getattr(payload, field)
        if value is not None:
            setattr(current_user, field, value.strip())

    current_user.updated_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    db.commit()
    db.refresh(current_user)
    return _profile_payload(current_user)


@router.get("/bookings", summary="Мои тренировки (включая детей)")
def list_my_bookings(
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)
    client_ids = _family_client_ids(current_user, db)

    query = db.query(Booking).filter(Booking.client_id.in_(client_ids))
    if status_filter:
        query = query.filter(Booking.status == status_filter)
    bookings = query.order_by(Booking.booked_at.desc()).all()

    result = []
    for booking in bookings:
        session = booking.session
        result.append(
            {
                "id": booking.id,
                "session_id": booking.session_id,
                "client_id": booking.client_id,
                "client_name": booking.client.full_name if booking.client else None,
                "workout_name": session.workout.name if session and session.workout else None,
                "club_name": session.club.name if session and session.club else None,
                "room_name": session.room.name if session and session.room else None,
                "trainer_name": session.trainer.user.full_name
                if session and session.trainer and session.trainer.user
                else None,
                "start_time": session.start_time if session else None,
                "end_time": session.end_time if session else None,
                "status": booking.status,
                "booked_at": booking.booked_at,
                "cancellation_reason": booking.cancellation_reason,
                "is_child": booking.client_id != current_user.id,
            }
        )
    return result


@router.post("/bookings/{booking_id}/cancel", summary="Отменить свою запись с указанием причины")
def cancel_my_booking(
    booking_id: int,
    reason: str = Query("Отменено клиентом", min_length=3, max_length=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)
    allowed_ids = _family_client_ids(current_user, db)
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking or booking.client_id not in allowed_ids:
        raise HTTPException(status_code=404, detail="Запись не найдена")
    return cancel_booking(db=db, booking_id=booking_id, reason=reason)


@router.get("/waitlist", summary="Мой лист ожидания")
def list_my_waitlist(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)
    client_ids = _family_client_ids(current_user, db)
    entries = db.query(Waitlist).filter(
        Waitlist.client_id.in_(client_ids),
        Waitlist.status.in_(["WAITING", "OFFERED"]),
    ).order_by(Waitlist.created_at.desc()).all()

    return [
        {
            "id": entry.id,
            "session_id": entry.session_id,
            "client_id": entry.client_id,
            "workout_name": entry.session.workout.name
            if entry.session and entry.session.workout
            else None,
            "club_name": entry.session.club.name
            if entry.session and entry.session.club
            else None,
            "start_time": entry.session.start_time if entry.session else None,
            "queue_position": entry.queue_position,
            "status": entry.status,
            "offer_expires_at": entry.offer_expires_at,
        }
        for entry in entries
    ]


@router.get("/memberships", summary="Мои абонементы и абонементы детей")
def list_my_memberships(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)
    client_ids = _family_client_ids(current_user, db)
    memberships = db.query(Membership).filter(
        Membership.client_id.in_(client_ids)
    ).order_by(Membership.id.desc()).all()

    today = datetime.now().date()
    result = []
    has_updates = False
    for membership in memberships:
        days_left = None
        cur_status = membership.status
        if membership.end_date:
            try:
                e_date = datetime.strptime(membership.end_date, "%Y-%m-%d").date()
                days_left = (e_date - today).days
                if days_left < 0 and cur_status == "ACTIVE":
                    cur_status = "EXPIRED"
                    membership.status = "EXPIRED"
                    has_updates = True
            except Exception:
                pass

        result.append(
            {
                "id": membership.id,
                "contract_number": membership.contract_number,
                "client_id": membership.client_id,
                "client_name": membership.client.full_name if membership.client else None,
                "tariff_id": membership.tariff_id,
                "tariff_name": membership.tariff.name if membership.tariff else None,
                "price": membership.tariff.price if membership.tariff else None,
                "is_freeze_allowed": membership.tariff.is_freeze_allowed if membership.tariff else 0,
                "max_freeze_days": membership.tariff.max_freeze_days if membership.tariff else 0,
                "min_freeze_duration": membership.tariff.min_freeze_duration if membership.tariff else 1,
                "home_club_id": membership.home_club_id,
                "home_club_name": membership.home_club.name if membership.home_club else None,
                "start_date": membership.start_date,
                "end_date": membership.end_date,
                "original_end_date": membership.original_end_date,
                "status": cur_status,
                "days_left": days_left,
                "remaining_freeze_days": membership.remaining_freeze_days,
                "total_frozen_days": membership.total_frozen_days,
                "purchased_at": membership.purchased_at,
                "freezes": membership.freezes or [],
            }
        )
    if has_updates:
        db.commit()
    return result


@router.post("/membership-requests", summary="Подать заявку на оформление абонемента (без онлайн-оплаты)")
def create_membership_request(
    payload: ClientMembershipRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)
    allowed_client_ids = _family_client_ids(current_user, db)
    target_client_id = payload.client_id or current_user.id
    if target_client_id not in allowed_client_ids:
        raise HTTPException(status_code=403, detail="Можно подать заявку только на себя или своего ребёнка")

    target_client = db.query(User).filter(User.id == target_client_id, User.is_active == 1).first()
    if not target_client:
        raise HTTPException(status_code=404, detail="Профиль клиента не найден")

    tariff = db.query(MembershipTariff).filter(MembershipTariff.id == payload.tariff_id, MembershipTariff.is_active == 1).first()
    if not tariff:
        raise HTTPException(status_code=404, detail="Выбранный тариф не найден или неактивен")

    club = db.query(Club).filter(Club.id == payload.home_club_id, Club.is_active == 1).first()
    if not club:
        raise HTTPException(status_code=404, detail="Выбранный клуб не найден")

    validate_client_tariff_age(target_client, tariff)

    existing_pending = db.query(Membership).filter(
        Membership.client_id == target_client.id,
        Membership.tariff_id == tariff.id,
        Membership.status == "PENDING",
    ).first()
    if existing_pending:
        raise HTTPException(
            status_code=400,
            detail="Заявка на этот тариф уже отправлена и ожидает подтверждения администратором",
        )

    now = datetime.now()
    now_str = now.strftime("%Y-%m-%d %H:%M:%S")
    today_date = now.date()
    duration_days = payload.duration_days or tariff.duration_days or 30
    end_date = today_date + timedelta(days=duration_days)
    start_str = today_date.strftime("%Y-%m-%d")
    end_str = end_date.strftime("%Y-%m-%d")
    contract_num = f"REQ-{now.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

    mem = Membership(
        contract_number=contract_num,
        client_id=target_client.id,
        tariff_id=tariff.id,
        home_club_id=club.id,
        start_date=start_str,
        end_date=end_str,
        original_end_date=end_str,
        status="PENDING",
        remaining_freeze_days=tariff.max_freeze_days if tariff.is_freeze_allowed else 0,
        total_frozen_days=0,
        purchased_at=now_str,
    )
    db.add(mem)
    db.flush()

    staff_users = (
        db.query(User)
        .join(Role, User.role_id == Role.id)
        .filter(
            User.is_active == 1,
            Role.code.in_(["NETWORK_ADMIN", "CLUB_ADMIN", "SALES_MANAGER"]),
        )
        .all()
    )
    comment_suffix = f" Комментарий: {payload.comment.strip()}" if payload.comment and payload.comment.strip() else ""
    for staff in staff_users:
        db.add(
            Notification(
                user_id=staff.id,
                notification_type="SYSTEM",
                title="Новая заявка на абонемент",
                message=(
                    f"Клиент {target_client.full_name} оставил(а) заявку {contract_num} на тариф «{tariff.name}» "
                    f"(клуб «{club.name}», {duration_days} дн.).{comment_suffix}"
                ),
                is_read=0,
                created_at=now_str,
            )
        )

    db.commit()
    db.refresh(mem)

    return {
        "success": True,
        "message": "Заявка отправлена администратору клуба. После подтверждения абонемент станет активным.",
        "id": mem.id,
        "contract_number": mem.contract_number,
        "status": mem.status,
        "client_id": target_client.id,
        "client_name": target_client.full_name,
        "tariff_id": tariff.id,
        "tariff_name": tariff.name,
        "home_club_id": club.id,
        "home_club_name": club.name,
        "start_date": mem.start_date,
        "end_date": mem.end_date,
        "duration_days": duration_days,
    }


@router.get("/family", summary="Моя семья (дети)")
def list_my_family(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)
    relations = db.query(FamilyRelation).filter(
        FamilyRelation.parent_user_id == current_user.id
    ).order_by(FamilyRelation.id.asc()).all()

    result = []
    for relation in relations:
        child = relation.child
        profile = child.client_profile if child else None
        result.append(
            {
                "relation_id": relation.id,
                "child_id": relation.child_user_id,
                "child_name": child.full_name if child else "Ребёнок",
                "birth_date": profile.birth_date if profile else None,
                "gender": profile.gender if profile else None,
                "relationship_type": relation.relationship_type,
                "can_manage_bookings": relation.can_manage_bookings,
                "can_manage_membership": relation.can_manage_membership,
            }
        )
    return result


@router.get("/family/parents", summary="Мои родители (для профиля ребёнка)")
def list_my_parents(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)
    relations = db.query(FamilyRelation).filter(
        FamilyRelation.child_user_id == current_user.id
    ).order_by(FamilyRelation.id.asc()).all()

    return [
        {
            "relation_id": relation.id,
            "parent_id": relation.parent_user_id,
            "parent_name": relation.parent.full_name if relation.parent else "Родитель",
            "parent_email": relation.parent.email if relation.parent else None,
            "relationship_type": relation.relationship_type,
            "can_manage_bookings": relation.can_manage_bookings,
            "can_manage_membership": relation.can_manage_membership,
        }
        for relation in relations
    ]


@router.get("/family/requests", summary="Запросы на семейную связь")
def list_family_link_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)
    incoming = db.query(FamilyLinkRequest).filter(
        FamilyLinkRequest.child_user_id == current_user.id,
        FamilyLinkRequest.status == "PENDING",
    ).order_by(FamilyLinkRequest.id.asc()).all()
    outgoing = db.query(FamilyLinkRequest).filter(
        FamilyLinkRequest.parent_user_id == current_user.id,
        FamilyLinkRequest.status == "PENDING",
    ).order_by(FamilyLinkRequest.id.asc()).all()

    return {
        "incoming": [_link_request_payload(item) for item in incoming],
        "outgoing": [_link_request_payload(item) for item in outgoing],
    }


@router.post("/family/request", summary="Отправить запрос на связывание профиля ребёнка")
@router.post("/family", summary="Отправить запрос на связывание профиля ребёнка")
def request_family_link(
    payload: FamilyLinkRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)

    login = payload.login.strip()
    phone_login = "".join(ch for ch in login if ch.isdigit() or ch == "+")
    child = db.query(User).filter(
        or_(
            User.email == login.lower(),
            User.phone == login,
            User.phone == phone_login,
        )
    ).first()
    if not child:
        raise HTTPException(status_code=404, detail="Пользователь с таким логином не найден")

    child_role = child.role.code if child.role else ""
    if child_role != "CLIENT":
        raise HTTPException(status_code=400, detail="Связывать можно только клиентский профиль")
    if child.id == current_user.id:
        raise HTTPException(status_code=400, detail="Нельзя добавить самого себя")

    already_related = db.query(FamilyRelation).filter(
        FamilyRelation.parent_user_id == current_user.id,
        FamilyRelation.child_user_id == child.id,
    ).first()
    if already_related:
        raise HTTPException(status_code=400, detail="Этот профиль уже связан с вашей семьёй")

    pending = db.query(FamilyLinkRequest).filter(
        FamilyLinkRequest.parent_user_id == current_user.id,
        FamilyLinkRequest.child_user_id == child.id,
        FamilyLinkRequest.status == "PENDING",
    ).first()
    if pending:
        raise HTTPException(status_code=400, detail="Запрос уже отправлен, ожидайте подтверждения")

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    link_request = FamilyLinkRequest(
        parent_user_id=current_user.id,
        child_user_id=child.id,
        relationship_type=payload.relationship_type,
        status="PENDING",
        created_at=now_str,
    )
    db.add(link_request)
    db.add(
        Notification(
            user_id=child.id,
            notification_type="SYSTEM",
            title="Запрос на семейную связь",
            message=(
                f"{current_user.full_name} хочет добавить ваш профиль в семью. "
                "Откройте раздел «Моя семья», чтобы подтвердить или отклонить запрос."
            ),
            is_read=0,
            created_at=now_str,
        )
    )
    db.commit()
    db.refresh(link_request)
    return {
        "request": _link_request_payload(link_request),
        "message": "Запрос отправлен. Профиль появится в семье после подтверждения ребёнком.",
    }


@router.post("/family/requests/{request_id}/confirm", summary="Подтвердить, что это ваш родитель")
def confirm_family_link(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)
    link_request = db.query(FamilyLinkRequest).filter(
        FamilyLinkRequest.id == request_id,
        FamilyLinkRequest.child_user_id == current_user.id,
        FamilyLinkRequest.status == "PENDING",
    ).first()
    if not link_request:
        raise HTTPException(status_code=404, detail="Запрос не найден или уже обработан")

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    relation = db.query(FamilyRelation).filter(
        FamilyRelation.parent_user_id == link_request.parent_user_id,
        FamilyRelation.child_user_id == link_request.child_user_id,
    ).first()
    if not relation:
        relation = FamilyRelation(
            parent_user_id=link_request.parent_user_id,
            child_user_id=link_request.child_user_id,
            relationship_type=link_request.relationship_type,
            can_manage_bookings=1,
            can_manage_membership=1,
            created_at=now_str,
        )
        db.add(relation)

    link_request.status = "CONFIRMED"
    link_request.confirmed_at = now_str
    parent = db.query(User).filter(User.id == link_request.parent_user_id).first()
    db.add(
        Notification(
            user_id=link_request.parent_user_id,
            notification_type="SYSTEM",
            title="Запрос подтверждён",
            message=f"{current_user.full_name} подтвердил семейную связь. Профиль добавлен в вашу семью.",
            is_read=0,
            created_at=now_str,
        )
    )
    db.commit()
    if relation.id is None:
        db.refresh(relation)

    return {
        "message": "Связь подтверждена. Родитель появился в вашем профиле, а вы — в профиле родителя.",
        "relation": {
            "relation_id": relation.id,
            "child_id": relation.child_user_id,
            "child_name": current_user.full_name,
            "parent_id": relation.parent_user_id,
            "parent_name": parent.full_name if parent else "Родитель",
            "relationship_type": relation.relationship_type,
            "can_manage_bookings": relation.can_manage_bookings,
            "can_manage_membership": relation.can_manage_membership,
        },
    }


@router.post("/family/requests/{request_id}/reject", summary="Отклонить запрос на семейную связь")
def reject_family_link(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)
    link_request = db.query(FamilyLinkRequest).filter(
        FamilyLinkRequest.id == request_id,
        FamilyLinkRequest.child_user_id == current_user.id,
        FamilyLinkRequest.status == "PENDING",
    ).first()
    if not link_request:
        raise HTTPException(status_code=404, detail="Запрос не найден или уже обработан")

    link_request.status = "REJECTED"
    link_request.confirmed_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    db.add(
        Notification(
            user_id=link_request.parent_user_id,
            notification_type="SYSTEM",
            title="Запрос отклонён",
            message=f"{current_user.full_name} отклонил запрос на семейную связь.",
            is_read=0,
            created_at=link_request.confirmed_at,
        )
    )
    db.commit()
    return {"message": "Запрос отклонён."}


@router.get("/notifications", summary="Уведомления клиента")
def list_my_notifications(
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)
    notifications = db.query(Notification).filter(
        Notification.user_id == current_user.id
    ).order_by(Notification.created_at.desc()).limit(limit).all()

    return [
        {
            "id": item.id,
            "type": item.notification_type,
            "title": item.title,
            "message": item.message,
            "is_read": item.is_read,
            "created_at": item.created_at,
        }
        for item in notifications
    ]


@router.post("/notifications/{notification_id}/read", summary="Отметить уведомление прочитанным")
def mark_notification_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)
    notification = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.user_id == current_user.id,
    ).first()
    if not notification:
        raise HTTPException(status_code=404, detail="Уведомление не найдено")

    notification.is_read = 1
    notification.read_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    db.commit()
    return {"success": True}