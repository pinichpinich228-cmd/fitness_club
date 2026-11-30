from typing import Optional

from pydantic import BaseModel, Field, field_validator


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
    first_name: Optional[str] = Field(None, min_length=1, max_length=100)
    last_name: Optional[str] = Field(None, min_length=1, max_length=100)
    middle_name: Optional[str] = Field(None, max_length=100)
    phone: Optional[str] = Field(None, min_length=6, max_length=50)
    birth_date: Optional[str] = Field(None, max_length=20)
    gender: Optional[str] = Field(None, max_length=10)
    emergency_contact_name: Optional[str] = Field(None, max_length=150)
    emergency_contact_phone: Optional[str] = Field(None, max_length=50)
    medical_clearance: Optional[int] = None
    medical_notes: Optional[str] = Field(None, max_length=2000)

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        phone = "".join(ch for ch in value.strip() if ch.isdigit() or ch == "+")
        if len(phone.replace("+", "")) < 7:
            raise ValueError("Введите корректный номер телефона")
        return phone


class FamilyMemberCreate(BaseModel):
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    birth_date: Optional[str] = Field(None, max_length=20)
    gender: Optional[str] = Field(None, max_length=10)
    relationship_type: str = Field("PARENT", max_length=50)
