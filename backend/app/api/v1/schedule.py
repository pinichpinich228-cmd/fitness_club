from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.schedule import WorkoutSession, Booking, Waitlist, Workout
from app.models.users import User
from app.schemas.schedule import SessionResponse, BookingResponse, WaitlistResponse, WorkoutResponse, BookingCreate
from app.services.booking_service import book_session, cancel_booking
from app.api.deps import get_current_user

router = APIRouter(prefix="/schedule", tags=["Расписание, бронирования и лист ожидания"])

@router.get("/sessions", response_model=List[SessionResponse], summary="Расписание тренировок")
def list_sessions(
    club_id: Optional[int] = Query(None, description="Фильтр по клубу"),
    date: Optional[str] = Query(None, description="Фильтр по дате (YYYY-MM-DD)"),
    trainer_id: Optional[int] = Query(None, description="Фильтр по тренеру"),
    db: Session = Depends(get_db)
):
    query = db.query(WorkoutSession)
    if club_id:
        query = query.filter(WorkoutSession.club_id == club_id)
    if date:
        query = query.filter(WorkoutSession.start_time.like(f"{date}%"))
    if trainer_id:
        query = query.filter(WorkoutSession.trainer_id == trainer_id)

    sessions = query.order_by(WorkoutSession.start_time.asc()).all()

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
            "waitlist_count": waitlist_cnt
        })
    return res

@router.get("/workouts", response_model=List[WorkoutResponse], summary="Каталог программ тренировок")
def list_workouts(db: Session = Depends(get_db)):
    return db.query(Workout).filter(Workout.is_active == 1).all()

@router.post("/sessions/{session_id}/book", summary="Записаться на тренировку (или встать в лист ожидания)")
def create_booking(
    session_id: int,
    payload: Optional[BookingCreate] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Если передан client_id (админ записывает клиента или родитель ребенка)
    target_client_id = current_user.id
    if payload and payload.client_id:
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
