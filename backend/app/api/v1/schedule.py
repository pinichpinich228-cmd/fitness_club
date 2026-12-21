from typing import List, Optional
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.schedule import WorkoutSession, Booking, Waitlist, Workout
from app.models.clubs import Room
from app.models.cms import Notification
from app.models.trainers import TrainerProfile
from app.models.users import FamilyRelation, User
from app.schemas.schedule import (
    SessionResponse,
    BookingResponse,
    WaitlistResponse,
    WorkoutResponse,
    BookingCreate,
    SessionCreate,
    SessionCancelRequest,
    SessionRescheduleRequest,
    WorkoutCreate
)
from app.services.booking_service import book_session, cancel_booking, parse_session_datetime, sync_past_session_statuses
from app.api.deps import get_current_user, require_roles

router = APIRouter(prefix="/schedule", tags=["Расписание, бронирования и лист ожидания"])

def build_sessions_payload(
    db: Session,
    club_id: Optional[int] = None,
    date: Optional[str] = None,
    trainer_id: Optional[int] = None,
    sort_order: Optional[str] = "asc",
    allowed_club_ids: Optional[List[int]] = None,
) -> List[dict]:
    """Формирует расписание. allowed_club_ids ограничивает выдачу клубами абонемента."""
    query = db.query(WorkoutSession)
    if club_id:
        query = query.filter(WorkoutSession.club_id == club_id)
    if allowed_club_ids is not None:
        if not allowed_club_ids:
            return []
        query = query.filter(WorkoutSession.club_id.in_(allowed_club_ids))
    if date:
        try:
            d_start = datetime.strptime(date[:10], "%Y-%m-%d")
            d_end = d_start + timedelta(days=1)
            query = query.filter(
                WorkoutSession.start_time >= d_start.strftime("%Y-%m-%d 00:00:00"),
                WorkoutSession.start_time < d_end.strftime("%Y-%m-%d 00:00:00"),
            )
        except ValueError:
            pass
    if trainer_id:
        query = query.filter(WorkoutSession.trainer_id == trainer_id)

    if sort_order == "desc":
        query = query.order_by(WorkoutSession.start_time.desc())
    else:
        query = query.order_by(WorkoutSession.start_time.asc())

    sessions = query.all()
    has_status_updates = sync_past_session_statuses(db, sessions=sessions, commit=False)

    res = []
    has_count_updates = False
    for s in sessions:
        confirmed_cnt = db.query(Booking).filter(
            Booking.session_id == s.id,
            Booking.status == "CONFIRMED"
        ).count()
        if s.booked_count != confirmed_cnt:
            s.booked_count = confirmed_cnt
            has_count_updates = True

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
            "booked_count": confirmed_cnt,
            "available_spots": max(0, s.capacity - confirmed_cnt),
            "status": s.status,
            "waitlist_count": waitlist_cnt,
            "is_child": bool(s.workout and s.workout.category and s.workout.category.code == "KIDS"),
        })
    if has_count_updates or has_status_updates:
        db.commit()
    return res


@router.get("/sessions", response_model=List[SessionResponse], summary="Расписание тренировок")
def list_sessions(
    club_id: Optional[int] = Query(None, description="Фильтр по клубу"),
    date: Optional[str] = Query(None, description="Фильтр по дате (YYYY-MM-DD)"),
    trainer_id: Optional[int] = Query(None, description="Фильтр по тренеру"),
    sort_order: Optional[str] = Query("asc", description="Порядок сортировки даты: asc / desc"),
    db: Session = Depends(get_db)
):
    return build_sessions_payload(
        db,
        club_id=club_id,
        date=date,
        trainer_id=trainer_id,
        sort_order=sort_order,
    )

def _assert_club_admin_owns_club(current_user: User, club_id: int) -> None:
    """Рецепция клуба (CLUB_ADMIN) может создавать и менять тренировки только в своём клубе."""
    role_code = current_user.role.code if current_user.role else ""
    if role_code == "CLUB_ADMIN":
        if not current_user.home_club_id:
            raise HTTPException(
                status_code=403,
                detail="Учётная запись администратора клуба не привязана к конкретному клубу",
            )
        if current_user.home_club_id != club_id:
            raise HTTPException(
                status_code=403,
                detail="Рецепция клуба может управлять тренировками только своего клуба",
            )


def validate_session_conflicts(
    db: Session,
    start_dt: datetime,
    end_dt: datetime,
    room_id: int,
    trainer_id: int,
    exclude_session_id: Optional[int] = None,
) -> None:
    """Запрещает пересечение тренировок по времени в одном зале или у одного тренера."""
    query = db.query(WorkoutSession).filter(
        WorkoutSession.status.in_(["SCHEDULED", "IN_PROGRESS"]),
    )
    if exclude_session_id is not None:
        query = query.filter(WorkoutSession.id != exclude_session_id)

    req_start = start_dt.replace(tzinfo=None) if start_dt.tzinfo else start_dt
    req_end = end_dt.replace(tzinfo=None) if end_dt.tzinfo else end_dt

    for existing in query.all():
        try:
            ex_start = parse_session_datetime(existing.start_time)
            ex_end = parse_session_datetime(existing.end_time) if existing.end_time else ex_start
            if ex_start.tzinfo:
                ex_start = ex_start.replace(tzinfo=None)
            if ex_end.tzinfo:
                ex_end = ex_end.replace(tzinfo=None)
        except Exception:
            continue

        if not (req_start < ex_end and req_end > ex_start):
            continue

        workout_name = existing.workout.name if existing.workout else "Тренировка"
        s_hm = ex_start.strftime("%H:%M")
        e_hm = ex_end.strftime("%H:%M")
        d_str = ex_start.strftime("%Y-%m-%d")

        if existing.room_id == room_id:
            room_name = existing.room.name if existing.room else f"#{room_id}"
            raise HTTPException(
                status_code=400,
                detail=f"В зале «{room_name}» в это время ({d_str} {s_hm}–{e_hm}) уже стоит тренировка «{workout_name}»",
            )

        if existing.trainer_id == trainer_id:
            trainer_name = (
                existing.trainer.user.full_name
                if existing.trainer and existing.trainer.user
                else f"#{trainer_id}"
            )
            club_name = existing.club.name if existing.club else ""
            club_part = f", {club_name}" if club_name else ""
            raise HTTPException(
                status_code=400,
                detail=f"У тренера {trainer_name} в это время ({d_str} {s_hm}–{e_hm}{club_part}) уже назначена тренировка «{workout_name}»",
            )


@router.post("/sessions", response_model=SessionResponse, summary="Создать сеанс тренировки в расписании")
def create_session(
    payload: SessionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN"))
):
    _assert_club_admin_owns_club(current_user, payload.club_id)
    room = db.query(Room).filter(Room.id == payload.room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Зал не найден")
    if room.club_id != payload.club_id:
        raise HTTPException(status_code=400, detail="Выбранный зал принадлежит другому клубу")

    trainer = db.query(TrainerProfile).filter(
        TrainerProfile.user_id == payload.trainer_id,
        TrainerProfile.is_active == 1,
    ).first()
    if not trainer:
        raise HTTPException(status_code=404, detail="Выбранный инструктор не найден")

    try:
        start_dt = parse_session_datetime(payload.start_time)
        end_dt = parse_session_datetime(payload.end_time)
    except Exception:
        raise HTTPException(status_code=400, detail="Некорректный формат даты и времени")

    if end_dt <= start_dt:
        raise HTTPException(status_code=400, detail="Время окончания должно быть позже времени начала")

    now = datetime.now(start_dt.tzinfo) if start_dt.tzinfo else datetime.now()
    if start_dt <= now:
        raise HTTPException(status_code=400, detail="Нельзя поставить тренировку в прошлое")

    validate_session_conflicts(db, start_dt, end_dt, payload.room_id, payload.trainer_id)

    capacity = payload.capacity if payload.capacity and payload.capacity > 0 else room.capacity
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    session = WorkoutSession(
        club_id=payload.club_id,
        room_id=payload.room_id,
        workout_id=payload.workout_id,
        trainer_id=payload.trainer_id,
        start_time=start_dt.strftime("%Y-%m-%d %H:%M:%S"),
        end_time=end_dt.strftime("%Y-%m-%d %H:%M:%S"),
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


@router.post("/sessions/{session_id}/cancel", summary="Отменить тренировку в расписании")
def cancel_session(
    session_id: int,
    payload: Optional[SessionCancelRequest] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN")),
):
    session = db.query(WorkoutSession).filter(WorkoutSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Тренировка не найдена")
    _assert_club_admin_owns_club(current_user, session.club_id)
    if session.status in ("COMPLETED", "CANCELLED"):
        raise HTTPException(status_code=400, detail=f"Нельзя отменить тренировку со статусом {session.status}")

    reason = (payload.reason if payload and payload.reason else None) or "Отменено администратором клуба"
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    workout_name = session.workout.name if session.workout else "Тренировка"

    session.status = "CANCELLED"
    session.cancellation_reason = reason
    session.booked_count = 0
    session.updated_at = now_str

    affected_client_ids = set()
    confirmed_bookings = db.query(Booking).filter(
        Booking.session_id == session.id,
        Booking.status == "CONFIRMED",
    ).all()
    for b in confirmed_bookings:
        b.status = "CANCELLED"
        b.cancelled_at = now_str
        b.cancellation_reason = f"Отмена тренировки: {reason}"
        affected_client_ids.add(b.client_id)

    active_waitlists = db.query(Waitlist).filter(
        Waitlist.session_id == session.id,
        Waitlist.status.in_(["WAITING", "OFFERED"]),
    ).all()
    for w in active_waitlists:
        w.status = "CANCELLED"
        w.updated_at = now_str
        affected_client_ids.add(w.client_id)

    for cid in affected_client_ids:
        db.add(
            Notification(
                user_id=cid,
                notification_type="SCHEDULE_CHANGE",
                title="Тренировка отменена",
                message=f"Занятие «{workout_name}» ({session.start_time}) отменено. Причина: {reason}",
                is_read=0,
                created_at=now_str,
            )
        )

    db.commit()
    return {
        "success": True,
        "message": f"Тренировка «{workout_name}» отменена (отменено записей: {len(confirmed_bookings)})",
        "session_id": session.id,
        "status": session.status,
        "cancelled_bookings": len(confirmed_bookings),
        "closed_waitlist": len(active_waitlists),
    }


@router.post("/sessions/{session_id}/reschedule", response_model=SessionResponse, summary="Перенести тренировку на другое время")
def reschedule_session(
    session_id: int,
    payload: SessionRescheduleRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("NETWORK_ADMIN", "CLUB_ADMIN")),
):
    session = db.query(WorkoutSession).filter(WorkoutSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Тренировка не найдена")
    _assert_club_admin_owns_club(current_user, session.club_id)
    if session.status in ("COMPLETED", "CANCELLED"):
        raise HTTPException(status_code=400, detail=f"Нельзя перенести тренировку со статусом {session.status}")

    try:
        start_dt = parse_session_datetime(payload.start_time)
        end_dt = parse_session_datetime(payload.end_time)
    except Exception:
        raise HTTPException(status_code=400, detail="Некорректный формат даты и времени")

    if end_dt <= start_dt:
        raise HTTPException(status_code=400, detail="Время окончания должно быть позже времени начала")

    now = datetime.now(start_dt.tzinfo) if start_dt.tzinfo else datetime.now()
    if start_dt <= now:
        raise HTTPException(status_code=400, detail="Нельзя перенести тренировку в прошлое")

    target_room_id = session.room_id
    if payload.room_id:
        room = db.query(Room).filter(Room.id == payload.room_id).first()
        if not room:
            raise HTTPException(status_code=404, detail="Выбранный зал не найден")
        if room.club_id != session.club_id:
            raise HTTPException(status_code=400, detail="Зал принадлежит другому клубу")
        target_room_id = room.id

    target_trainer_id = session.trainer_id
    if payload.trainer_id:
        trainer = db.query(TrainerProfile).filter(TrainerProfile.user_id == payload.trainer_id).first()
        if not trainer:
            raise HTTPException(status_code=404, detail="Выбранный инструктор не найден")
        target_trainer_id = trainer.user_id

    validate_session_conflicts(
        db,
        start_dt,
        end_dt,
        target_room_id,
        target_trainer_id,
        exclude_session_id=session.id,
    )

    session.room_id = target_room_id
    session.trainer_id = target_trainer_id

    old_start = session.start_time
    new_start_str = start_dt.strftime("%Y-%m-%d %H:%M:%S")
    new_end_str = end_dt.strftime("%Y-%m-%d %H:%M:%S")
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    session.start_time = new_start_str
    session.end_time = new_end_str
    session.status = "SCHEDULED"
    session.updated_at = now_str

    confirmed_cnt = db.query(Booking).filter(
        Booking.session_id == session.id,
        Booking.status == "CONFIRMED",
    ).count()
    session.booked_count = confirmed_cnt

    waitlist_cnt = db.query(Waitlist).filter(
        Waitlist.session_id == session.id,
        Waitlist.status.in_(["WAITING", "OFFERED"]),
    ).count()

    affected_client_ids = {
        b.client_id
        for b in db.query(Booking).filter(Booking.session_id == session.id, Booking.status == "CONFIRMED").all()
    } | {
        w.client_id
        for w in db.query(Waitlist).filter(
            Waitlist.session_id == session.id,
            Waitlist.status.in_(["WAITING", "OFFERED"]),
        ).all()
    }

    workout_name = session.workout.name if session.workout else "Тренировка"
    reason_suffix = f" Комментарий: {payload.reason.strip()}" if payload.reason and payload.reason.strip() else ""
    for cid in affected_client_ids:
        db.add(
            Notification(
                user_id=cid,
                notification_type="SCHEDULE_CHANGE",
                title="Тренировка перенесена",
                message=f"Занятие «{workout_name}» перенесено с {old_start} на {new_start_str}.{reason_suffix}",
                is_read=0,
                created_at=now_str,
            )
        )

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
        "booked_count": confirmed_cnt,
        "available_spots": max(0, session.capacity - confirmed_cnt),
        "status": session.status,
        "waitlist_count": waitlist_cnt,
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
