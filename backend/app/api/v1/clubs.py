from typing import List
from datetime import datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.clubs import Club, City, Facility
from app.models.users import User
from app.schemas.clubs import ClubResponse, CityResponse, FacilityResponse, ClubCreate, ClubUpdate
from app.api.deps import require_roles

router = APIRouter(prefix="/clubs", tags=["Клубы и инфраструктура"])

@router.get("/", response_model=List[ClubResponse], summary="Список всех клубов сети")
def list_clubs(city_id: int = None, db: Session = Depends(get_db)):
    query = db.query(Club).filter(Club.is_active == 1)
    if city_id:
        query = query.filter(Club.city_id == city_id)
    return query.all()

@router.post("/", response_model=ClubResponse, summary="Добавить новый клуб сети")
def create_club(
    payload: ClubCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN"))
):
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    slug = payload.slug
    if not slug:
        slug = f"club-{uuid.uuid4().hex[:6]}"

    # Проверка уникальности slug
    existing = db.query(Club).filter(Club.slug == slug).first()
    if existing:
        slug = f"{slug}-{uuid.uuid4().hex[:4]}"

    new_club = Club(
        city_id=payload.city_id,
        name=payload.name,
        slug=slug,
        address=payload.address,
        phone=payload.phone,
        email=payload.email,
        opening_hours=payload.opening_hours,
        description=payload.description,
        main_photo_url=payload.main_photo_url or "https://images.unsplash.com/photo-1534438327276-14e5300c3a48",
        is_active=1,
        created_at=now_str,
        updated_at=now_str
    )
    db.add(new_club)
    db.commit()
    db.refresh(new_club)
    return new_club

@router.get("/cities", response_model=List[CityResponse], summary="Города присутствия")
def list_cities(db: Session = Depends(get_db)):
    return db.query(City).filter(City.is_active == 1).all()

@router.get("/facilities", response_model=List[FacilityResponse], summary="Справочник удобств/инфраструктуры")
def list_facilities(db: Session = Depends(get_db)):
    return db.query(Facility).all()

@router.get("/{club_id}", response_model=ClubResponse, summary="Карточка клуба")
def get_club(club_id: int, db: Session = Depends(get_db)):
    club = db.query(Club).filter(Club.id == club_id).first()
    if not club:
        raise HTTPException(status_code=404, detail="Клуб не найден")
    return club

@router.put("/{club_id}", response_model=ClubResponse, summary="Редактировать клуб (только админ сети)")
def update_club(
    club_id: int,
    payload: ClubUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN"))
):
    club = db.query(Club).filter(Club.id == club_id).first()
    if not club:
        raise HTTPException(status_code=404, detail="Клуб не найден")

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    if payload.city_id is not None:
        club.city_id = payload.city_id
    if payload.name is not None:
        club.name = payload.name
    if payload.address is not None:
        club.address = payload.address
    if payload.phone is not None:
        club.phone = payload.phone
    if payload.email is not None:
        club.email = payload.email
    if payload.opening_hours is not None:
        club.opening_hours = payload.opening_hours
    if payload.description is not None:
        club.description = payload.description
    if payload.main_photo_url is not None:
        club.main_photo_url = payload.main_photo_url
    if payload.is_active is not None:
        club.is_active = payload.is_active

    club.updated_at = now_str
    db.commit()
    db.refresh(club)
    return club


@router.delete("/{club_id}", summary="Удалить (деактивировать) клуб сети (только админ сети)")
def delete_club(
    club_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN")),
):
    club = db.query(Club).filter(Club.id == club_id, Club.is_active == 1).first()
    if not club:
        raise HTTPException(status_code=404, detail="Клуб не найден")

    club.is_active = 0
    club.updated_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    db.commit()
    return {"success": True, "message": f"Клуб «{club.name}» удалён", "club_id": club.id}
