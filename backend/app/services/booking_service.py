from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.models.schedule import WorkoutSession, Booking, Waitlist
from app.models.cms import Notification
from app.models.users import User

def book_session(db: Session, session_id: int, client_id: int, booked_by_user_id: int):
    # 1. Проверяем существование сессии
    session = db.query(WorkoutSession).filter(WorkoutSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Сессия расписания не найдена")

    if session.status != "SCHEDULED":
        raise HTTPException(status_code=400, detail=f"Нельзя записаться на сессию со статусом {session.status}")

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

    # 4. Проверяем вместимость
    # В SQLite триггер следит за session.booked_count
    if session.booked_count < session.capacity:
        # Есть свободные места
        new_booking = Booking(
            session_id=session_id,
            client_id=client_id,
            booked_by_user_id=booked_by_user_id,
            status="CONFIRMED",
            booked_at=datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        )
        db.add(new_booking)
        
        # Если триггер не сработал или для надежности
        session.booked_count += 1
        db.commit()
        db.refresh(new_booking)
        return {
            "type": "BOOKING",
            "message": "Бронирование успешно подтверждено",
            "booking": new_booking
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
            "waitlist": waitlist_entry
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
    if session and session.booked_count > 0:
        session.booked_count -= 1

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
