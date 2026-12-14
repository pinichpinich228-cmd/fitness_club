from datetime import datetime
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


def _now_for_session(session: WorkoutSession) -> datetime:
    start = _session_start(session)
    return datetime.now(start.tzinfo) if start.tzinfo else datetime.now()


def _is_session_bookable(session: WorkoutSession | None) -> bool:
    """Сессия ещё актуальна: запланирована и время начала не прошло."""
    if session is None or session.status != "SCHEDULED":
        return False
    return _session_start(session) > _now_for_session(session)


def _confirmed_count(db: Session, session_id: int) -> int:
    """Свежий подсчёт подтверждённых записей (booked_count может быть устаревшим)."""
    return db.query(Booking).filter(
        Booking.session_id == session_id,
        Booking.status == "CONFIRMED",
    ).count()


def _sync_booked_count(db: Session, session: WorkoutSession) -> None:
    session.booked_count = _confirmed_count(db, session.id)


def _create_or_restore_booking(
    db: Session,
    session: WorkoutSession,
    client_id: int,
    booked_by_user_id: int,
) -> Booking:
    """Создаёт подтверждённую запись либо восстанавливает ранее отменённую.

    У пары (session_id, client_id) может быть UNIQUE-ограничение, поэтому
    повторная запись выполняется через UPDATE старой строки.
    """
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    booking = db.query(Booking).filter(
        Booking.session_id == session.id,
        Booking.client_id == client_id,
    ).first()

    if booking is not None:
        booking.status = "CONFIRMED"
        booking.booked_by_user_id = booked_by_user_id
        booking.booked_at = now_str
        booking.cancelled_at = None
        booking.cancellation_reason = None
    else:
        booking = Booking(
            session_id=session.id,
            client_id=client_id,
            booked_by_user_id=booked_by_user_id,
            status="CONFIRMED",
            booked_at=now_str,
        )
        db.add(booking)

    # Триггер trg_booking_insert обновляет booked_count только на INSERT,
    # поэтому счётчик синхронизируем вручную после сброса в БД.
    db.flush()
    _sync_booked_count(db, session)
    return booking


def _renumber_waitlist(db: Session, session_id: int) -> None:
    """Перенумеровывает активную очередь после выбывания участника."""
    active = db.query(Waitlist).filter(
        Waitlist.session_id == session_id,
        Waitlist.status == "WAITING",
    ).order_by(Waitlist.queue_position.asc(), Waitlist.created_at.asc()).all()
    for position, entry in enumerate(active, start=1):
        if entry.queue_position != position:
            entry.queue_position = position


def _notify(
    db: Session,
    user_id: int,
    notification_type: str,
    title: str,
    message: str,
) -> None:
    db.add(Notification(
        user_id=user_id,
        notification_type=notification_type,
        title=title,
        message=message,
        is_read=0,
        created_at=datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    ))


def _client_age_on_date(client: User, on_date: datetime) -> int | None:
    profile = getattr(client, "client_profile", None)
    birth_str = profile.birth_date if profile else None
    if not birth_str:
        return None
    try:
        b_date = datetime.strptime(birth_str, "%Y-%m-%d").date()
    except Exception:
        return None
    d = on_date.date()
    return d.year - b_date.year - ((d.month, d.day) < (b_date.month, b_date.day))


def _validate_workout_age(db: Session, session: WorkoutSession, client_id: int) -> None:
    """Проверяет, подходит ли возраст клиента под ограничения категории тренировки."""
    workout = session.workout
    category = workout.category if workout else None
    if category is None:
        return

    min_age = category.min_age if category.min_age is not None else 0
    max_age = category.max_age if category.max_age is not None else 120
    # Ограничение не задано (дефолт 0-120) — пропускаем.
    if min_age <= 0 and max_age >= 120:
        return

    client = db.query(User).filter(User.id == client_id).first()
    if client is None:
        raise HTTPException(status_code=404, detail="Клиент не найден")

    age = _client_age_on_date(client, _session_start(session))
    if age is None:
        raise HTTPException(
            status_code=400,
            detail=(
                "Не указана дата рождения клиента. "
                "Заполните дату рождения в профиле, чтобы записаться на эту тренировку."
            ),
        )

    if age < min_age or age > max_age:
        workout_name = workout.name if workout else "Тренировка"
        raise HTTPException(
            status_code=400,
            detail=(
                f"Тренировка «{workout_name}» подходит для возраста {min_age}–{max_age} лет. "
                f"Возраст клиента: {age} лет — запись невозможна."
            ),
        )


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

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    # Закрываем зависшие записи листа ожидания у начавшихся, завершённых
    # или отменённых тренировок — записаться в них уже нельзя.
    stale_waitlists = (
        db.query(Waitlist)
        .join(WorkoutSession, Waitlist.session_id == WorkoutSession.id)
        .filter(
            WorkoutSession.status.in_(["IN_PROGRESS", "COMPLETED", "CANCELLED"]),
            Waitlist.status.in_(["WAITING", "OFFERED"]),
        )
        .all()
    )
    if stale_waitlists:
        for w in stale_waitlists:
            w.status = "EXPIRED"
            w.offer_expires_at = None
            w.updated_at = now_str
        changed = True

    # Просроченные предложения (старая схема OFFERED) возвращаем в очередь,
    # чтобы они не зависали и не блокировали FIFO-продвижение.
    expired_offers = db.query(Waitlist).filter(
        Waitlist.status == "OFFERED",
        Waitlist.offer_expires_at.isnot(None),
        Waitlist.offer_expires_at < now_str,
    ).all()
    if expired_offers:
        for w in expired_offers:
            w.status = "WAITING"
            w.offer_expires_at = None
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

    # 3.1. Проверяем возраст клиента для выбранной тренировки (важно для детских занятий).
    _validate_workout_age(db, session, client_id)

    # 4. Вместимость считаем по фактическим подтверждённым записям:
    #    session.booked_count может устареть, а list_sessions всё равно его пересчитывает.
    confirmed_count = _confirmed_count(db, session_id)
    if session.booked_count != confirmed_count:
        session.booked_count = confirmed_count

    if confirmed_count < session.capacity:
        new_booking = _create_or_restore_booking(db, session, client_id, booked_by_user_id)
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

    # 5. Мест нет -> ставим в лист ожидания (FIFO).
    #    Попасть в очередь можно только в актуальную (ещё не начавшуюся) тренировку.
    max_pos = db.query(Waitlist.queue_position).filter(
        Waitlist.session_id == session_id,
        Waitlist.status.in_(["WAITING", "OFFERED"])
    ).order_by(Waitlist.queue_position.desc()).first()

    next_pos = (max_pos[0] + 1) if max_pos else 1
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    waitlist_entry = Waitlist(
        session_id=session_id,
        client_id=client_id,
        requested_by_user_id=booked_by_user_id,
        queue_position=next_pos,
        status="WAITING",
        created_at=now_str,
        updated_at=now_str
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

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    booking.status = "CANCELLED"
    booking.cancelled_at = now_str
    booking.cancellation_reason = reason
    db.flush()

    promoted_client = None
    promoted_booking_id = None

    if session is not None:
        if _is_session_bookable(session) and _confirmed_count(db, session.id) < session.capacity:
            # FIFO: первый в очереди автоматически получает освободившееся место.
            next_in_queue = db.query(Waitlist).filter(
                Waitlist.session_id == session.id,
                Waitlist.status.in_(["WAITING", "OFFERED"]),
            ).order_by(Waitlist.queue_position.asc(), Waitlist.created_at.asc()).first()

            if next_in_queue is not None:
                next_in_queue.status = "CONVERTED"
                next_in_queue.offer_expires_at = None
                next_in_queue.updated_at = now_str

                promoted_booking = _create_or_restore_booking(
                    db,
                    session,
                    next_in_queue.client_id,
                    next_in_queue.requested_by_user_id or next_in_queue.client_id,
                )
                _notify(
                    db,
                    next_in_queue.client_id,
                    "WAITLIST_OFFER",
                    "Вы записаны на тренировку!",
                    (
                        "Освободилось место в листе ожидания — запись на тренировку "
                        f"«{session.workout.name if session.workout else 'групповое занятие'}» "
                        f"({session.start_time}) подтверждена автоматически."
                    ),
                )
                promoted_client = next_in_queue.client_id
                promoted_booking_id = promoted_booking.id
                _renumber_waitlist(db, session.id)
        else:
            # Тренировка уже началась/отменена — очередь больше не актуальна.
            stale_entries = db.query(Waitlist).filter(
                Waitlist.session_id == session.id,
                Waitlist.status.in_(["WAITING", "OFFERED"]),
            ).all()
            for entry in stale_entries:
                entry.status = "EXPIRED"
                entry.offer_expires_at = None
                entry.updated_at = now_str

    db.commit()

    return {
        "success": True,
        "message": "Бронирование отменено",
        "promoted_client_id": promoted_client,
        "promoted_booking_id": promoted_booking_id,
    }
