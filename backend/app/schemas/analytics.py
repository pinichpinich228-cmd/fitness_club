from typing import List, Dict, Any
from pydantic import BaseModel

class DashboardKPIs(BaseModel):
    total_active_members: int
    today_sessions_count: int
    frozen_memberships_count: int
    pending_requests_count: int = 0
    total_revenue_month: float
    waitlist_active_count: int
    recent_payments: List[Dict[str, Any]]
    upcoming_sessions: List[Dict[str, Any]]
