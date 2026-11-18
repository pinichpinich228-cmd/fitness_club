from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_password_hash
from app.models.users import User, ClientProfile, FamilyRelation
from app.models.memberships import Membership
from app.schemas.clients import ClientResponse, ClientCreate, FamilyMemberResponse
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
    users = query.offset(skip).limit(limit).all()

    result = []
    for u in users:
        result.append({
            "id": u.id,
            "email": u.email,
            "phone": u.phone,
            "first_name": u.first_name,
            "last_name": u.last_name,
            "middle_name": u.middle_name,
            "is_active": u.is_active,
            "created_at": u.created_at,
            "profile": u.client_profile
        })
    return result

@router.post("/", response_model=ClientResponse, summary="Регистрация нового клиента")
def create_client(
    payload: ClientCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN", "SALES_MANAGER"))
):
    existing = db.query(User).filter((User.email == payload.email) | (User.phone == payload.phone)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Пользователь с таким email или телефоном уже существует")

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    new_user = User(
        role_id=1,  # CLIENT
        email=payload.email,
        phone=payload.phone,
        password_hash=get_password_hash(payload.password),
        first_name=payload.first_name,
        last_name=payload.last_name,
        middle_name=payload.middle_name,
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
        created_at=now_str
    )
    db.add(profile)
    db.commit()
    db.refresh(new_user)

    return {
        "id": new_user.id,
        "email": new_user.email,
        "phone": new_user.phone,
        "first_name": new_user.first_name,
        "last_name": new_user.last_name,
        "middle_name": new_user.middle_name,
        "is_active": new_user.is_active,
        "created_at": new_user.created_at,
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
