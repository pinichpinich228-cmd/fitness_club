from datetime import date, datetime, time
from typing import Any, Optional

from sqlalchemy import Boolean, Date, DateTime, Integer, String, Time
from sqlalchemy.dialects.postgresql import ENUM as PG_ENUM
from sqlalchemy.types import TypeDecorator


class IntBool(TypeDecorator):
    """Хранит 0/1 в SQLite и BOOLEAN в PostgreSQL, всегда возвращая int (0/1) в Python."""

    impl = Integer
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(Boolean())
        return dialect.type_descriptor(Integer())

    def process_bind_param(self, value: Any, dialect):
        if value is None:
            return None
        if dialect.name == "postgresql":
            return bool(int(value)) if isinstance(value, (int, str)) and str(value).isdigit() else bool(value)
        return 1 if bool(value) else 0

    def process_result_value(self, value: Any, dialect) -> Optional[int]:
        if value is None:
            return None
        return 1 if bool(value) else 0


class IsoDateStr(TypeDecorator):
    """Хранит YYYY-MM-DD в SQLite TEXT и DATE в PostgreSQL, возвращая str в Python."""

    impl = String(20)
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(Date())
        return dialect.type_descriptor(String(20))

    def process_bind_param(self, value: Any, dialect):
        if value is None or (isinstance(value, str) and not value.strip()):
            return None
        if dialect.name == "postgresql":
            if isinstance(value, datetime):
                return value.date()
            if isinstance(value, date):
                return value
            return datetime.strptime(str(value).strip()[:10], "%Y-%m-%d").date()
        if isinstance(value, (date, datetime)):
            return value.strftime("%Y-%m-%d")
        return str(value).strip()[:10]

    def process_result_value(self, value: Any, dialect) -> Optional[str]:
        if value is None:
            return None
        if isinstance(value, (date, datetime)):
            return value.strftime("%Y-%m-%d")
        return str(value)[:10]


class IsoDateTimeStr(TypeDecorator):
    """Хранит YYYY-MM-DD HH:MM:SS в SQLite TEXT и TIMESTAMPTZ в PostgreSQL, возвращая str."""

    impl = String(50)
    cache_ok = True

    @staticmethod
    def _parse_dt(value: Any) -> datetime:
        if isinstance(value, datetime):
            return value
        if isinstance(value, date):
            return datetime(value.year, value.month, value.day)
        text = str(value).strip().replace(" ", "T")
        if text.endswith("Z"):
            text = text[:-1] + "+00:00"
        if len(text) == 10:
            return datetime.strptime(text, "%Y-%m-%d")
        try:
            return datetime.fromisoformat(text)
        except ValueError:
            return datetime.fromisoformat(text[:19])

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(DateTime(timezone=True))
        return dialect.type_descriptor(String(50))

    def process_bind_param(self, value: Any, dialect):
        if value is None or (isinstance(value, str) and not value.strip()):
            return None
        if dialect.name == "postgresql":
            return self._parse_dt(value)
        if isinstance(value, datetime):
            return value.strftime("%Y-%m-%d %H:%M:%S")
        return str(value).strip()

    def process_result_value(self, value: Any, dialect) -> Optional[str]:
        if value is None:
            return None
        if isinstance(value, datetime):
            dt = value.astimezone().replace(tzinfo=None) if value.tzinfo else value
            return dt.strftime("%Y-%m-%d %H:%M:%S")
        return str(value)


class IsoTimeStr(TypeDecorator):
    """Хранит HH:MM:SS в SQLite TEXT и TIME в PostgreSQL, возвращая str в Python."""

    impl = String(20)
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(Time())
        return dialect.type_descriptor(String(20))

    def process_bind_param(self, value: Any, dialect):
        if value is None or (isinstance(value, str) and not value.strip()):
            return None
        if dialect.name == "postgresql":
            if isinstance(value, time):
                return value
            text = str(value).strip()
            fmt = "%H:%M:%S" if len(text) >= 8 else "%H:%M"
            return datetime.strptime(text[:8], fmt).time()
        if isinstance(value, time):
            return value.strftime("%H:%M:%S")
        return str(value).strip()

    def process_result_value(self, value: Any, dialect) -> Optional[str]:
        if value is None:
            return None
        if isinstance(value, time):
            return value.strftime("%H:%M:%S")
        return str(value)


class PgEnumStr(TypeDecorator):
    """Использует PostgreSQL ENUM в Postgres и VARCHAR(50) в SQLite."""

    impl = String(50)
    cache_ok = True

    def __init__(self, enum_name: str, *values: str):
        self.enum_name = enum_name
        self.values = values
        super().__init__(50)

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(PG_ENUM(*self.values, name=self.enum_name, create_type=False))
        return dialect.type_descriptor(String(50))
