from typing import Optional
from pydantic import BaseModel

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    user_id: int
    name: str

class TokenPayload(BaseModel):
    sub: Optional[str] = None
    role: Optional[str] = None
    exp: Optional[int] = None

class LoginRequest(BaseModel):
    email: str
    password: str


class UserAuthResponse(BaseModel):
    id: int
    email: str
    phone: str
    first_name: str
    last_name: str
    role_code: str
    role_name: str
    home_club_id: Optional[int] = None
    home_club_name: Optional[str] = None

    class Config:
        from_attributes = True
