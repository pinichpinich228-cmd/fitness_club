from fastapi import APIRouter
from app.api.v1 import (
    analytics,
    auth,
    client_portal,
    clubs,
    clients,
    memberships,
    payments,
    schedule,
    trainers,
)

api_router = APIRouter()

api_router.include_router(auth.router)
api_router.include_router(client_portal.router)
api_router.include_router(clubs.router)
api_router.include_router(clients.router)
api_router.include_router(trainers.router)
api_router.include_router(memberships.router)
api_router.include_router(schedule.router)
api_router.include_router(payments.router)
api_router.include_router(analytics.router)

