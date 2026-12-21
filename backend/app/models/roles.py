from sqlalchemy import Column, Integer, String, Text
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.db_types import PgEnumStr

class Role(Base):
    __tablename__ = "roles"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(
        PgEnumStr("role_code", "CLIENT", "TRAINER", "CLUB_ADMIN", "NETWORK_ADMIN", "SALES_MANAGER", "ACCOUNTANT"),
        unique=True,
        nullable=False,
    )
    name = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)

    users = relationship("User", back_populates="role")
