from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api.v1.router import api_router

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="REST API для управления сетью премиальных фитнес-клубов (Веб-админка + Мобильное приложение)",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json"
)

# Настройка CORS для взаимодействия с веб-админкой (React/Vite) и мобильным клиентом
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # В продакшене ограничить адресом веб-админки
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Подключение всех API роутов версии 1
app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/", tags=["Системные"])
def root():
    return {
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "online",
        "docs_url": "/docs",
        "api_v1": settings.API_V1_STR
    }

@app.get("/health", tags=["Системные"])
def health_check():
    return {"status": "ok"}
