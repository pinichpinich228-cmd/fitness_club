from fastapi import APIRouter
from app.api.v1 import auth, clubs, clients, memberships, schedule, payments, analytics, trainers

api_router = APIRouter()

api_router.include_router(auth.router)
api_router.include_router(clubs.router)
api_router.include_router(clients.router)
api_router.include_router(trainers.router)
api_router.include_router(memberships.router)
api_router.include_router(schedule.router)
api_router.include_router(payments.router)
api_router.include_router(analytics.router)

