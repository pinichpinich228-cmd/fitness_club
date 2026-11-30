from datetime import datetime
from typing import List, Optional
import random
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.security import create_access_token, get_password_hash
from app.models.clubs import Club, ClubFacility
from app.models.cms import Notification
from app.models.memberships import Membership
from app.models.roles import Role
from app.models.schedule import Booking, Waitlist
from app.models.users import ClientProfile, FamilyRelation, User
from app.schemas.client_portal import (
    ClientProfileUpdate,
    ClientRegisterRequest,
    ClientRegisterResponse,
    FamilyMemberCreate,
)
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

    if payload.phone and payload.phone != current_user.phone:
        conflict = db.query(User).filter(
            User.phone == payload.phone,
            User.id != current_user.id,
        ).first()
        if conflict:
            raise HTTPException(status_code=400, detail="Этот телефон уже используется")
        current_user.phone = payload.phone

    for field in ("first_name", "last_name", "middle_name"):
        value = getattr(payload, field)
        if value is not None:
            setattr(current_user, field, value.strip())

    current_user.updated_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    profile = current_user.client_profile
    if not profile:
        profile = ClientProfile(
            user_id=current_user.id,
            created_at=current_user.created_at,
        )
        db.add(profile)

    profile_fields = (
        "birth_date",
        "gender",
        "emergency_contact_name",
        "emergency_contact_phone",
        "medical_clearance",
        "medical_notes",
    )
    for field in profile_fields:
        value = getattr(payload, field)
        if value is not None:
            setattr(profile, field, value)

    db.commit()
    db.refresh(current_user)
    db.refresh(profile)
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

    return [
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
            "status": membership.status,
            "remaining_freeze_days": membership.remaining_freeze_days,
            "total_frozen_days": membership.total_frozen_days,
            "purchased_at": membership.purchased_at,
            "freezes": membership.freezes or [],
        }
        for membership in memberships
    ]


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


@router.post("/family", summary="Добавить ребёнка в профиль")
def add_family_member(
    payload: FamilyMemberCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _ensure_client_user(current_user)

    role = db.query(Role).filter(Role.code == "CLIENT").first()
    if not role:
        raise HTTPException(status_code=500, detail="Роль CLIENT не найдена")

    suffix = uuid.uuid4().hex[:10]
    child_email = f"child.{suffix}@family.primefitness.local"
    child_phone = "+7" + "".join(str(random.randint(0, 9)) for _ in range(10))
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    child = User(
        role_id=role.id,
        email=child_email,
        phone=child_phone,
        password_hash=get_password_hash(uuid.uuid4().hex),
        first_name=payload.first_name.strip(),
        last_name=payload.last_name.strip(),
        is_active=1,
        created_at=now_str,
        updated_at=now_str,
    )
    db.add(child)
    db.flush()

    db.add(
        ClientProfile(
            user_id=child.id,
            birth_date=payload.birth_date,
            gender=payload.gender,
            medical_clearance=0,
            created_at=now_str,
        )
    )
    relation = FamilyRelation(
        parent_user_id=current_user.id,
        child_user_id=child.id,
        relationship_type=payload.relationship_type,
        can_manage_bookings=1,
        can_manage_membership=1,
        created_at=now_str,
    )
    db.add(relation)
    db.commit()
    db.refresh(relation)

    return {
        "relation_id": relation.id,
        "child_id": child.id,
        "child_name": child.full_name,
        "birth_date": payload.birth_date,
        "gender": payload.gender,
        "relationship_type": relation.relationship_type,
        "can_manage_bookings": relation.can_manage_bookings,
        "can_manage_membership": relation.can_manage_membership,
    }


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
