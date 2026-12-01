from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.schedule import WorkoutSession, Booking, Waitlist, Workout
from app.models.clubs import Room
from app.models.trainers import TrainerProfile
from app.models.users import FamilyRelation, User
from app.schemas.schedule import (
    SessionResponse,
    BookingResponse,
    WaitlistResponse,
    WorkoutResponse,
    BookingCreate,
    SessionCreate,
    WorkoutCreate
)
from app.services.booking_service import book_session, cancel_booking
from app.api.deps import get_current_user, require_roles

router = APIRouter(prefix="/schedule", tags=["Расписание, бронирования и лист ожидания"])

@router.get("/sessions", response_model=List[SessionResponse], summary="Расписание тренировок")
def list_sessions(
    club_id: Optional[int] = Query(None, description="Фильтр по клубу"),
    date: Optional[str] = Query(None, description="Фильтр по дате (YYYY-MM-DD)"),
    trainer_id: Optional[int] = Query(None, description="Фильтр по тренеру"),
    sort_order: Optional[str] = Query("asc", description="Порядок сортировки даты: asc / desc"),
    db: Session = Depends(get_db)
):
    query = db.query(WorkoutSession)
    if club_id:
        query = query.filter(WorkoutSession.club_id == club_id)
    if date:
        query = query.filter(WorkoutSession.start_time.like(f"{date}%"))
    if trainer_id:
        query = query.filter(WorkoutSession.trainer_id == trainer_id)

    if sort_order == "desc":
        query = query.order_by(WorkoutSession.start_time.desc())
    else:
        query = query.order_by(WorkoutSession.start_time.asc())

    sessions = query.all()

    res = []
    for s in sessions:
        waitlist_cnt = db.query(Waitlist).filter(
            Waitlist.session_id == s.id,
            Waitlist.status.in_(["WAITING", "OFFERED"])
        ).count()

        res.append({
            "id": s.id,
            "club_id": s.club_id,
            "club_name": s.club.name if s.club else None,
            "room_id": s.room_id,
            "room_name": s.room.name if s.room else None,
            "workout_id": s.workout_id,
            "workout_name": s.workout.name if s.workout else None,
            "trainer_id": s.trainer_id,
            "trainer_name": s.trainer.user.full_name if s.trainer and s.trainer.user else None,
            "start_time": s.start_time,
            "end_time": s.end_time,
            "capacity": s.capacity,
            "booked_count": s.booked_count,
            "available_spots": max(0, s.capacity - s.booked_count),
            "status": s.status,
            "waitlist_count": waitlist_cnt,
            "is_child": bool(s.workout and s.workout.category and s.workout.category.code == "KIDS"),
        })
    return res

@router.post("/sessions", response_model=SessionResponse, summary="Создать сеанс тренировки в расписании")
def create_session(
    payload: SessionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN"))
):
    room = db.query(Room).filter(Room.id == payload.room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Зал не найден")

    capacity = payload.capacity if payload.capacity and payload.capacity > 0 else room.capacity
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    session = WorkoutSession(
        club_id=payload.club_id,
        room_id=payload.room_id,
        workout_id=payload.workout_id,
        trainer_id=payload.trainer_id,
        start_time=payload.start_time,
        end_time=payload.end_time,
        capacity=capacity,
        booked_count=0,
        status="SCHEDULED",
        created_at=now_str,
        updated_at=now_str
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    return {
        "id": session.id,
        "club_id": session.club_id,
        "club_name": session.club.name if session.club else None,
        "room_id": session.room_id,
        "room_name": session.room.name if session.room else None,
        "workout_id": session.workout_id,
        "workout_name": session.workout.name if session.workout else None,
        "trainer_id": session.trainer_id,
        "trainer_name": session.trainer.user.full_name if session.trainer and session.trainer.user else None,
        "start_time": session.start_time,
        "end_time": session.end_time,
        "capacity": session.capacity,
        "booked_count": session.booked_count,
        "available_spots": session.capacity,
        "status": session.status,
        "waitlist_count": 0,
        "is_child": bool(session.workout and session.workout.category and session.workout.category.code == "KIDS"),
    }

@router.get("/workouts", response_model=List[WorkoutResponse], summary="Каталог программ тренировок")
def list_workouts(db: Session = Depends(get_db)):
    return db.query(Workout).filter(Workout.is_active == 1).all()

@router.post("/workouts", response_model=WorkoutResponse, summary="Создать новую программу тренировок")
def create_workout(
    payload: WorkoutCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN"))
):
    workout = Workout(
        category_id=payload.category_id,
        name=payload.name,
        description=payload.description,
        duration_minutes=payload.duration_minutes,
        intensity_level=payload.intensity_level,
        is_active=1
    )
    db.add(workout)
    db.commit()
    db.refresh(workout)
    return workout

@router.post("/sessions/{session_id}/book", summary="Записаться на тренировку (или встать в лист ожидания)")
def create_booking(
    session_id: int,
    payload: Optional[BookingCreate] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    role_code = current_user.role.code if current_user.role else ""
    if role_code == "SALES_MANAGER":
        raise HTTPException(
            status_code=403,
            detail="Отдел продаж не может записывать клиентов на тренировки",
        )

    # Если передан client_id (админ записывает клиента или родитель ребенка)
    target_client_id = current_user.id
    if payload:
        if payload.session_id != session_id:
            raise HTTPException(status_code=400, detail="Несовпадение сессии в адресе и теле запроса")

        if payload.client_id and payload.client_id != current_user.id:
            if role_code == "CLIENT":
                allowed_child = db.query(FamilyRelation).filter(
                    FamilyRelation.parent_user_id == current_user.id,
                    FamilyRelation.child_user_id == payload.client_id,
                    FamilyRelation.can_manage_bookings == 1,
                ).first()
                if not allowed_child:
                    raise HTTPException(
                        status_code=403,
                        detail="Записывать можно только своего ребёнка",
                    )
            target_client_id = payload.client_id

    result = book_session(
        db=db,
        session_id=session_id,
        client_id=target_client_id,
        booked_by_user_id=current_user.id
    )
    return result

@router.post("/bookings/{booking_id}/cancel", summary="Отменить запись (с авто-продвижением FIFO очереди)")
def cancel_existing_booking(
    booking_id: int,
    reason: Optional[str] = "Отменено пользователем",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = cancel_booking(db=db, booking_id=booking_id, reason=reason)
    return result

@router.get("/sessions/{session_id}/bookings", response_model=List[BookingResponse], summary="Список записей на конкретную тренировку")
def list_session_bookings(session_id: int, db: Session = Depends(get_db)):
    bookings = db.query(Booking).filter(Booking.session_id == session_id).order_by(Booking.booked_at.asc()).all()
    res = []
    for b in bookings:
        res.append({
            "id": b.id,
            "session_id": b.session_id,
            "client_id": b.client_id,
            "client_name": b.client.full_name if b.client else None,
            "workout_name": b.session.workout.name if b.session and b.session.workout else None,
            "start_time": b.session.start_time if b.session else None,
            "status": b.status,
            "booked_at": b.booked_at
        })
    return res

@router.get("/waitlist", response_model=List[WaitlistResponse], summary="Текущий лист ожидания")
def list_waitlists(session_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(Waitlist)
    if session_id:
        query = query.filter(Waitlist.session_id == session_id)
    waitlists = query.order_by(Waitlist.queue_position.asc()).all()

    res = []
    for w in waitlists:
        res.append({
            "id": w.id,
            "session_id": w.session_id,
            "client_id": w.client_id,
            "client_name": w.client.full_name if w.client else None,
            "queue_position": w.queue_position,
            "status": w.status,
            "offer_expires_at": w.offer_expires_at,
            "created_at": w.created_at
        })
    return res
