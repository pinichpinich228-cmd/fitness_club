from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.models.schedule import WorkoutSession, Booking, Waitlist
from app.models.cms import Notification
from app.models.users import User


def parse_session_datetime(value) -> datetime:
    """Приводит строковое время сессии из БД к datetime (учитывая пробел/T/таймзону)."""
    if isinstance(value, datetime):
        return value

    text = str(value).strip().replace(" ", "T")
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    try:
        return datetime.fromisoformat(text)
    except ValueError:
        return datetime.fromisoformat(text[:19])


def _session_start(session: WorkoutSession) -> datetime:
    return parse_session_datetime(session.start_time)


def sync_past_session_statuses(db: Session, sessions: list[WorkoutSession] | None = None, commit: bool = True) -> bool:
    """Автоматически обновляет статусы прошедших/текущих сессий (COMPLETED / IN_PROGRESS)
    и закрывает активные записи в листе ожидания у завершённых или отменённых тренировок."""
    target_sessions = sessions if sessions is not None else db.query(WorkoutSession).filter(
        WorkoutSession.status.in_(["SCHEDULED", "IN_PROGRESS"])
    ).all()

    changed = False
    for s in target_sessions:
        if s.status not in ("SCHEDULED", "IN_PROGRESS"):
            continue
        try:
            start_dt = parse_session_datetime(s.start_time)
            end_dt = parse_session_datetime(s.end_time) if s.end_time else start_dt
        except Exception:
            continue

        now = datetime.now(start_dt.tzinfo) if start_dt.tzinfo else datetime.now()
        if end_dt <= now:
            if s.status != "COMPLETED":
                s.status = "COMPLETED"
                changed = True
        elif start_dt <= now < end_dt:
            if s.status != "IN_PROGRESS":
                s.status = "IN_PROGRESS"
                changed = True

    # Закрываем зависшие записи листа ожидания у уже завершённых или отменённых тренировок
    stale_waitlists = (
        db.query(Waitlist)
        .join(WorkoutSession, Waitlist.session_id == WorkoutSession.id)
        .filter(
            WorkoutSession.status.in_(["COMPLETED", "CANCELLED"]),
            Waitlist.status.in_(["WAITING", "OFFERED"]),
        )
        .all()
    )
    if stale_waitlists:
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        for w in stale_waitlists:
            w.status = "EXPIRED"
            w.updated_at = now_str
        changed = True

    if changed and commit:
        db.commit()
    return changed


def book_session(db: Session, session_id: int, client_id: int, booked_by_user_id: int):
    # 1. Проверяем существование сессии
    session = db.query(WorkoutSession).filter(WorkoutSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Сессия расписания не найдена")

    if session.status != "SCHEDULED":
        raise HTTPException(status_code=400, detail=f"Нельзя записаться на сессию со статусом {session.status}")

    start_time = _session_start(session)
    now = datetime.now(start_time.tzinfo) if start_time.tzinfo else datetime.now()
    if start_time <= now:
        raise HTTPException(
            status_code=400,
            detail="Нельзя записаться на тренировку, время проведения которой уже прошло",
        )

    # 2. Проверяем, не записан ли уже клиент
    existing_booking = db.query(Booking).filter(
        Booking.session_id == session_id,
        Booking.client_id == client_id,
        Booking.status == "CONFIRMED"
    ).first()
    if existing_booking:
        raise HTTPException(status_code=400, detail="Клиент уже записан на эту тренировку")

    # 3. Проверяем, не находится ли уже в листе ожидания
    existing_waitlist = db.query(Waitlist).filter(
        Waitlist.session_id == session_id,
        Waitlist.client_id == client_id,
        Waitlist.status.in_(["WAITING", "OFFERED"])
    ).first()
    if existing_waitlist:
        raise HTTPException(status_code=400, detail=f"Клиент уже в листе ожидания (позиция {existing_waitlist.queue_position})")

    # 4. Проверяем вместимость (триггеры в БД автоматически обновляют session.booked_count)
    if session.booked_count < session.capacity:
        # Проверяем, не было ли ранее отмененной брони (UNIQUE session_id + client_id)
        prev_cancelled = db.query(Booking).filter(
            Booking.session_id == session_id,
            Booking.client_id == client_id,
            Booking.status != "CONFIRMED"
        ).first()

        if prev_cancelled:
            prev_cancelled.status = "CONFIRMED"
            prev_cancelled.booked_by_user_id = booked_by_user_id
            prev_cancelled.booked_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            prev_cancelled.cancelled_at = None
            prev_cancelled.cancellation_reason = None
            # Триггер trg_booking_insert срабатывает только на INSERT, поэтому при восстановлении обновляем счетчик вручную
            session.booked_count += 1
            new_booking = prev_cancelled
        else:
            new_booking = Booking(
                session_id=session_id,
                client_id=client_id,
                booked_by_user_id=booked_by_user_id,
                status="CONFIRMED",
                booked_at=datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            )
            db.add(new_booking)

        db.commit()
        db.refresh(new_booking)
        db.refresh(session)
        return {
            "type": "BOOKING",
            "message": "Бронирование успешно подтверждено",
            "booking": {
                "id": new_booking.id,
                "session_id": new_booking.session_id,
                "client_id": new_booking.client_id,
                "status": new_booking.status
            }
        }
    else:
        # Мест нет -> Ставим в лист ожидания (FIFO)
        max_pos = db.query(Waitlist.queue_position).filter(
            Waitlist.session_id == session_id,
            Waitlist.status == "WAITING"
        ).order_by(Waitlist.queue_position.desc()).first()

        next_pos = (max_pos[0] + 1) if max_pos else 1

        waitlist_entry = Waitlist(
            session_id=session_id,
            client_id=client_id,
            requested_by_user_id=booked_by_user_id,
            queue_position=next_pos,
            status="WAITING",
            created_at=datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            updated_at=datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        )
        db.add(waitlist_entry)
        db.commit()
        db.refresh(waitlist_entry)
        return {
            "type": "WAITLIST",
            "message": f"Свободных мест нет. Клиент добавлен в лист ожидания (позиция #{next_pos})",
            "waitlist": {
                "id": waitlist_entry.id,
                "session_id": waitlist_entry.session_id,
                "client_id": waitlist_entry.client_id,
                "queue_position": waitlist_entry.queue_position,
                "status": waitlist_entry.status
            }
        }

def cancel_booking(db: Session, booking_id: int, reason: str = "Отменено клиентом/администратором"):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Бронирование не найдено")

    if booking.status != "CONFIRMED":
        raise HTTPException(status_code=400, detail="Бронирование уже отменено")

    session = db.query(WorkoutSession).filter(WorkoutSession.id == booking.session_id).first()

    booking.status = "CANCELLED"
    booking.cancelled_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    booking.cancellation_reason = reason

    # Триггер trg_booking_cancel в БД автоматически уменьшит booked_count
    db.commit()

    # FIFO Продвижение: ищем первого в очереди
    promoted_client = None
    next_in_queue = db.query(Waitlist).filter(
        Waitlist.session_id == session.id,
        Waitlist.status == "WAITING"
    ).order_by(Waitlist.queue_position.asc()).first()

    if next_in_queue:
        next_in_queue.status = "OFFERED"
        expire_time = datetime.now() + timedelta(hours=2)
        next_in_queue.offer_expires_at = expire_time.strftime("%Y-%m-%d %H:%M:%S")
        next_in_queue.updated_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        # Создаем уведомление для клиента
        notif = Notification(
            user_id=next_in_queue.client_id,
            notification_type="WAITLIST_OFFER",
            title="Освободилось место на тренировку!",
            message=f"Вам предложено место на сессию #{session.id}. Подтвердите запись до {next_in_queue.offer_expires_at}.",
            is_read=0,
            created_at=datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        )
        db.add(notif)
        db.commit()
        promoted_client = next_in_queue.client_id

    return {
        "success": True,
        "message": "Бронирование отменено",
        "promoted_client_id": promoted_client
    }
