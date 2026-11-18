from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.clubs import Club, City, Facility
from app.schemas.clubs import ClubResponse, CityResponse, FacilityResponse

router = APIRouter(prefix="/clubs", tags=["Клубы и инфраструктура"])

@router.get("/", response_model=List[ClubResponse], summary="Список всех клубов сети")
def list_clubs(city_id: int = None, db: Session = Depends(get_db)):
    query = db.query(Club).filter(Club.is_active == 1)
    if city_id:
        query = query.filter(Club.city_id == city_id)
    return query.all()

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
