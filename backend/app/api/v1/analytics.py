from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.core.database import get_db
from app.models.memberships import Membership
from app.models.schedule import WorkoutSession, Waitlist
from app.models.payments import Payment
from app.schemas.analytics import DashboardKPIs
from app.services.booking_service import sync_past_session_statuses

router = APIRouter(prefix="/analytics", tags=["Аналитика и Дашборд"])

@router.get("/dashboard", response_model=DashboardKPIs, summary="Сводные показатели для дашборда")
def get_dashboard_kpis(db: Session = Depends(get_db)):
    sync_past_session_statuses(db)

    active_members = db.query(Membership).filter(Membership.status == "ACTIVE").count()
    frozen_members = db.query(Membership).filter(Membership.status == "FROZEN").count()
    pending_requests = db.query(Membership).filter(Membership.status == "PENDING").count()
    today_sessions = db.query(WorkoutSession).filter(WorkoutSession.status.in_(["SCHEDULED", "IN_PROGRESS"])).count()
    active_waitlist = db.query(Waitlist).filter(Waitlist.status.in_(["WAITING", "OFFERED"])).count()

    total_revenue = db.query(func.sum(Payment.amount)).filter(Payment.status == "SUCCESS").scalar() or 0.0

    recent_payments_raw = db.query(Payment).order_by(Payment.id.desc()).limit(5).all()
    recent_payments = []
    for p in recent_payments_raw:
        recent_payments.append({
            "id": p.id,
            "order_number": p.order_number,
            "amount": p.amount,
            "method": p.payment_method,
            "client": p.client.full_name if p.client else "Клиент",
            "date": p.created_at
        })

    upcoming_sessions_raw = (
        db.query(WorkoutSession)
        .filter(WorkoutSession.status.in_(["SCHEDULED", "IN_PROGRESS"]))
        .order_by(WorkoutSession.start_time.asc())
        .limit(5)
        .all()
    )
    upcoming_sessions = []
    for s in upcoming_sessions_raw:
        upcoming_sessions.append({
            "id": s.id,
            "workout": s.workout.name if s.workout else "Тренировка",
            "club": s.club.name if s.club else "",
            "time": s.start_time,
            "capacity": f"{s.booked_count}/{s.capacity}"
        })

    return {
        "total_active_members": active_members,
        "today_sessions_count": today_sessions,
        "frozen_memberships_count": frozen_members,
        "pending_requests_count": pending_requests,
        "total_revenue_month": float(total_revenue),
        "waitlist_active_count": active_waitlist,
        "recent_payments": recent_payments,
        "upcoming_sessions": upcoming_sessions
    }
