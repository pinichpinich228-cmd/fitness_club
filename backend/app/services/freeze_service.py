from datetime import datetime, date, timedelta
from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.models.memberships import Membership, MembershipFreeze
from app.models.cms import Notification

def apply_freeze(db: Session, membership_id: int, start_date_str: str, end_date_str: str, reason: str, approved_by_user_id: int):
    membership = db.query(Membership).filter(Membership.id == membership_id).first()
    if not membership:
        raise HTTPException(status_code=404, detail="Абонемент не найден")

    if membership.status not in ["ACTIVE", "FROZEN"]:
        raise HTTPException(status_code=400, detail=f"Нельзя заморозить абонемент со статусом {membership.status}")

    tariff = membership.tariff
    if not tariff or tariff.is_freeze_allowed != 1:
        raise HTTPException(status_code=400, detail="Заморозка не предусмотрена условиями данного тарифа")

    # Расчет количества дней
    try:
        d1 = datetime.strptime(start_date_str, "%Y-%m-%d").date()
        d2 = datetime.strptime(end_date_str, "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(status_code=400, detail="Формат даты должен быть YYYY-MM-DD")

    if d2 < d1:
        raise HTTPException(status_code=400, detail="Дата окончания заморозки не может быть раньше даты начала")

    # Включая оба дня
    duration_days = (d2 - d1).days + 1

    if duration_days < tariff.min_freeze_duration:
        raise HTTPException(
            status_code=400,
            detail=f"Минимальный срок заморозки по данному тарифу составляет {tariff.min_freeze_duration} дней (запрошено: {duration_days})"
        )

    if duration_days > membership.remaining_freeze_days:
        raise HTTPException(
            status_code=400,
            detail=f"Недостаточно доступных дней заморозки. Доступно: {membership.remaining_freeze_days}, запрошено: {duration_days}"
        )

    # Применяем заморозку
    current_end_date = datetime.strptime(membership.end_date, "%Y-%m-%d").date()
    new_end_date = current_end_date + timedelta(days=duration_days)

    membership.end_date = new_end_date.strftime("%Y-%m-%d")
    membership.remaining_freeze_days -= duration_days
    membership.total_frozen_days += duration_days
    membership.status = "FROZEN"

    freeze_record = MembershipFreeze(
        membership_id=membership.id,
        start_date=start_date_str,
        end_date=end_date_str,
        duration_days=duration_days,
        reason=reason,
        status="ACTIVE",
        requested_at=datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        approved_by_user_id=approved_by_user_id,
        notes="Заморозка оформлена через систему управления"
    )
    db.add(freeze_record)

    # Уведомление клиенту
    notif = Notification(
        user_id=membership.client_id,
        notification_type="FREEZE_STATUS",
        title="Абонемент заморожен",
        message=f"Ваш абонемент #{membership.contract_number} успешно заморожен с {start_date_str} по {end_date_str} ({duration_days} дн.). Срок действия продлен до {membership.end_date}.",
        is_read=0,
        created_at=datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    )
    db.add(notif)
    db.commit()
    db.refresh(freeze_record)

    return {
        "success": True,
        "message": f"Заморозка на {duration_days} дней успешно активирована",
        "new_end_date": membership.end_date,
        "remaining_freeze_days": membership.remaining_freeze_days,
        "freeze": freeze_record
    }

def unfreeze_membership(db: Session, membership_id: int, user_id: int):
    membership = db.query(Membership).filter(Membership.id == membership_id).first()
    if not membership:
        raise HTTPException(status_code=404, detail="Абонемент не найден")

    if membership.status != "FROZEN":
        raise HTTPException(status_code=400, detail="Абонемент не находится в статусе заморозки")

    # Ищем активную запись заморозки
    active_freeze = db.query(MembershipFreeze).filter(
        MembershipFreeze.membership_id == membership.id,
        MembershipFreeze.status == "ACTIVE"
    ).order_by(MembershipFreeze.id.desc()).first()

    today = date.today()
    today_str = today.strftime("%Y-%m-%d")
    restored_days = 0

    if active_freeze:
        freeze_start = datetime.strptime(active_freeze.start_date, "%Y-%m-%d").date()
        freeze_end = datetime.strptime(active_freeze.end_date, "%Y-%m-%d").date()

        if today < freeze_end:
            if today < freeze_start:
                # Отмена запланированной заморозки, которая ещё не началась
                restored_days = active_freeze.duration_days
                active_freeze.cancellation_date = today_str
                active_freeze.status = "CANCELLED"
            else:
                # Разморозка раньше срока: считаем фактически потраченные дни (>= 1)
                used_days = max(1, (today - freeze_start).days)
                restored_days = max(0, active_freeze.duration_days - used_days)
                active_freeze.end_date = today_str
                active_freeze.duration_days = used_days
                active_freeze.cancellation_date = today_str
                active_freeze.status = "COMPLETED"

            # Возвращаем неиспользованные дни обратно
            membership.remaining_freeze_days += restored_days
            membership.total_frozen_days = max(0, membership.total_frozen_days - restored_days)

            # Сдвигаем дату окончания абонемента обратно на количество неиспользованных дней
            cur_end = datetime.strptime(membership.end_date, "%Y-%m-%d").date()
            new_end = cur_end - timedelta(days=restored_days)
            membership.end_date = new_end.strftime("%Y-%m-%d")
        else:
            active_freeze.status = "COMPLETED"
    
    membership.status = "ACTIVE"

    notif = Notification(
        user_id=membership.client_id,
        notification_type="FREEZE_STATUS",
        title="Абонемент разморожен",
        message=f"Ваш абонемент #{membership.contract_number} успешно разморожен. Статус: АКТИВЕН. Дата окончания: {membership.end_date}." + (f" Возвращено {restored_days} дн. заморозки." if restored_days > 0 else ""),
        is_read=0,
        created_at=datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    )
    db.add(notif)
    db.commit()
    db.refresh(membership)

    return {
        "success": True,
        "message": f"Абонемент успешно разморожен. Возвращено {restored_days} неиспользованных дней заморозки." if restored_days > 0 else "Абонемент успешно разморожен.",
        "status": membership.status,
        "end_date": membership.end_date,
        "remaining_freeze_days": membership.remaining_freeze_days
    }
