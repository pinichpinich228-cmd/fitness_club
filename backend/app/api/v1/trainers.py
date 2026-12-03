from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_password_hash
from app.models.trainers import TrainerProfile, Specialization, TrainerSpecialization
from app.models.users import User
from app.schemas.trainers import TrainerResponse, TrainerCreate, TrainerUpdate, SpecializationResponse
from app.api.deps import require_roles

router = APIRouter(prefix="/trainers", tags=["Тренерский состав"])

@router.get("/", response_model=List[TrainerResponse], summary="Список всех тренеров")
def list_trainers(club_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(TrainerProfile).join(User, TrainerProfile.user_id == User.id).filter(TrainerProfile.is_active == 1)
    if club_id:
        query = query.filter(TrainerProfile.home_club_id == club_id)

    profiles = query.all()
    res = []
    for tp in profiles:
        u = tp.user
        res.append({
            "user_id": tp.user_id,
            "full_name": u.full_name if u else "Тренер",
            "email": u.email if u else "",
            "phone": u.phone if u else "",
            "home_club_id": tp.home_club_id,
            "home_club_name": tp.home_club.name if tp.home_club else None,
            "title": tp.title,
            "bio": tp.bio,
            "experience_years": tp.experience_years,
            "rating": tp.rating,
            "avatar_url": tp.avatar_url,
            "is_personal": tp.is_personal,
            "is_group": tp.is_group,
            "is_active": tp.is_active,
            "specializations": tp.specializations
        })
    return res

@router.get("/specializations", response_model=List[SpecializationResponse], summary="Справочник направлений/специализаций")
def list_specializations(db: Session = Depends(get_db)):
    return db.query(Specialization).all()

@router.post("/", response_model=TrainerResponse, summary="Добавить нового тренера (только админ сети)")
def create_trainer(
    payload: TrainerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN"))
):
    existing = db.query(User).filter((User.email == payload.email) | (User.phone == payload.phone)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Пользователь с таким email или телефоном уже существует")

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    new_user = User(
        role_id=2,  # TRAINER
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

    profile = TrainerProfile(
        user_id=new_user.id,
        home_club_id=payload.home_club_id,
        title=payload.title,
        bio=payload.bio,
        experience_years=payload.experience_years,
        rating=5.0,
        is_personal=payload.is_personal,
        is_group=payload.is_group,
        is_active=1
    )
    db.add(profile)
    db.flush()

    if payload.specialization_ids:
        for spec_id in payload.specialization_ids:
            ts = TrainerSpecialization(trainer_id=new_user.id, specialization_id=spec_id)
            db.add(ts)

    db.commit()
    db.refresh(profile)

    return {
        "user_id": profile.user_id,
        "full_name": new_user.full_name,
        "email": new_user.email,
        "phone": new_user.phone,
        "home_club_id": profile.home_club_id,
        "home_club_name": profile.home_club.name if profile.home_club else None,
        "title": profile.title,
        "bio": profile.bio,
        "experience_years": profile.experience_years,
        "rating": profile.rating,
        "avatar_url": profile.avatar_url,
        "is_personal": profile.is_personal,
        "is_group": profile.is_group,
        "is_active": profile.is_active,
        "specializations": profile.specializations
    }

@router.put("/{trainer_id}", response_model=TrainerResponse, summary="Редактировать данные тренера (только админ сети)")
def update_trainer(
    trainer_id: int,
    payload: TrainerUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN"))
):
    profile = db.query(TrainerProfile).filter(TrainerProfile.user_id == trainer_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Тренер не найден")

    user = profile.user
    if payload.email and payload.email != user.email:
        conflict = db.query(User).filter(User.email == payload.email, User.id != trainer_id).first()
        if conflict:
            raise HTTPException(status_code=400, detail="Этот email уже используется другим пользователем")
        user.email = payload.email

    if payload.phone and payload.phone != user.phone:
        conflict = db.query(User).filter(User.phone == payload.phone, User.id != trainer_id).first()
        if conflict:
            raise HTTPException(status_code=400, detail="Этот номер телефона уже используется другим пользователем")
        user.phone = payload.phone

    if payload.first_name is not None:
        user.first_name = payload.first_name
    if payload.last_name is not None:
        user.last_name = payload.last_name
    if payload.middle_name is not None:
        user.middle_name = payload.middle_name

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    user.updated_at = now_str

    if payload.home_club_id is not None:
        profile.home_club_id = payload.home_club_id
    if payload.title is not None:
        profile.title = payload.title
    if payload.bio is not None:
        profile.bio = payload.bio
    if payload.experience_years is not None:
        profile.experience_years = payload.experience_years
    if payload.rating is not None:
        profile.rating = payload.rating
    if payload.is_personal is not None:
        profile.is_personal = payload.is_personal
    if payload.is_group is not None:
        profile.is_group = payload.is_group
    if payload.is_active is not None:
        profile.is_active = payload.is_active
        user.is_active = payload.is_active

    if payload.specialization_ids is not None:
        db.query(TrainerSpecialization).filter(TrainerSpecialization.trainer_id == trainer_id).delete()
        for spec_id in payload.specialization_ids:
            db.add(TrainerSpecialization(trainer_id=trainer_id, specialization_id=spec_id))

    db.commit()
    db.refresh(profile)
    db.refresh(user)

    return {
        "user_id": profile.user_id,
        "full_name": user.full_name,
        "email": user.email,
        "phone": user.phone,
        "home_club_id": profile.home_club_id,
        "home_club_name": profile.home_club.name if profile.home_club else None,
        "title": profile.title,
        "bio": profile.bio,
        "experience_years": profile.experience_years,
        "rating": profile.rating,
        "avatar_url": profile.avatar_url,
        "is_personal": profile.is_personal,
        "is_group": profile.is_group,
        "is_active": profile.is_active,
        "specializations": profile.specializations
    }


@router.delete("/{trainer_id}", summary="Удалить (деактивировать) тренера (только админ сети)")
def delete_trainer(
    trainer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN")),
):
    profile = db.query(TrainerProfile).filter(
        TrainerProfile.user_id == trainer_id,
        TrainerProfile.is_active == 1,
    ).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Тренер не найден")

    profile.is_active = 0
    if profile.user:
        profile.user.is_active = 0
        profile.user.updated_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    db.commit()
    return {
        "success": True,
        "message": f"Тренер «{profile.user.full_name if profile.user else trainer_id}» удалён",
        "trainer_id": trainer_id,
    }
