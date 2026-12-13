from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import verify_password, create_access_token
from app.models.users import User
from app.schemas.auth import Token, UserAuthResponse, LoginRequest
from app.api.deps import get_current_user

router = APIRouter(prefix="/auth", tags=["Аутентификация"])

@router.post("/login", response_model=Token, summary="Авторизация (OAuth2 / Swagger)")
def login_for_swagger(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный email или пароль",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if user.is_active != 1:
        raise HTTPException(status_code=400, detail="Пользователь неактивен")

    role_code = user.role.code if user.role else "CLIENT"
    token = create_access_token(subject=user.id, role=role_code)
    return {
        "access_token": token,
        "token_type": "bearer",
        "role": role_code,
        "user_id": user.id,
        "name": f"{user.first_name} {user.last_name}"
    }

@router.post("/login-json", response_model=Token, summary="Авторизация через JSON (для SPA и Мобилки)")
def login_json(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный email или пароль"
        )
    role_code = user.role.code if user.role else "CLIENT"
    token = create_access_token(subject=user.id, role=role_code)
    return {
        "access_token": token,
        "token_type": "bearer",
        "role": role_code,
        "user_id": user.id,
        "name": f"{user.first_name} {user.last_name}"
    }

@router.get("/me", response_model=UserAuthResponse, summary="Текущий профиль пользователя")
def get_current_user_profile(current_user: User = Depends(get_current_user)):
    return {
        "id": current_user.id,
        "email": current_user.email,
        "phone": current_user.phone,
        "first_name": current_user.first_name,
        "last_name": current_user.last_name,
        "role_code": current_user.role.code if current_user.role else "UNKNOWN",
        "role_name": current_user.role.name if current_user.role else "Без роли",
        "home_club_id": current_user.home_club_id,
        "home_club_name": current_user.home_club.name if current_user.home_club else None,
    }
