from datetime import datetime, timedelta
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
