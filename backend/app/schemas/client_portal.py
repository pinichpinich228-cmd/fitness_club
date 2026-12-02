from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ClientRegisterRequest(BaseModel):
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    middle_name: Optional[str] = Field(None, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    phone: str = Field(..., min_length=6, max_length=50)
    password: str = Field(..., min_length=6, max_length=72)
    birth_date: Optional[str] = Field(None, max_length=20)
    gender: Optional[str] = Field(None, max_length=10)
    emergency_contact_name: Optional[str] = Field(None, max_length=150)
    emergency_contact_phone: Optional[str] = Field(None, max_length=50)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        email = value.strip().lower()
        if "@" not in email or "." not in email.split("@")[-1]:
            raise ValueError("Введите корректный email")
        return email

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, value: str) -> str:
        phone = "".join(ch for ch in value.strip() if ch.isdigit() or ch == "+")
        if len(phone.replace("+", "")) < 7:
            raise ValueError("Введите корректный номер телефона")
        return phone


class ClientRegisterResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    user_id: int
    name: str
    email: str
    phone: str


class ClientProfileUpdate(BaseModel):
    """Клиент может менять только ФИО, остальные поля редактирует администратор клуба."""

    model_config = ConfigDict(extra="ignore")

    first_name: Optional[str] = Field(None, min_length=1, max_length=100)
    last_name: Optional[str] = Field(None, min_length=1, max_length=100)
    middle_name: Optional[str] = Field(None, max_length=100)

    @field_validator("first_name", "last_name")
    @classmethod
    def validate_name(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and not value.strip():
            raise ValueError("Имя и фамилия не могут быть пустыми")
        return value


class FamilyMemberCreate(BaseModel):
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    birth_date: Optional[str] = Field(None, max_length=20)
    gender: Optional[str] = Field(None, max_length=10)
    relationship_type: str = Field("PARENT", max_length=50)


class FamilyLinkRequestCreate(BaseModel):
    """Логин (email или телефон) существующего профиля, с которым нужно связаться."""

    login: str = Field(..., min_length=3, max_length=150)
    relationship_type: str = Field("PARENT", max_length=50)

    @field_validator("login")
    @classmethod
    def normalize_login(cls, value: str) -> str:
        login = value.strip()
        if len(login) < 3:
            raise ValueError("Введите логин (email или телефон)")
        return login


class ClientMembershipRequestCreate(BaseModel):
    tariff_id: int
    home_club_id: int
    duration_days: int = Field(30, ge=1, le=1095)
    client_id: Optional[int] = None
    comment: Optional[str] = Field(None, max_length=500)