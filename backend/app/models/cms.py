from sqlalchemy import Column, Integer, String, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.core.db_types import IntBool, IsoDateTimeStr, PgEnumStr

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    notification_type = Column(
        PgEnumStr(
            "notification_type",
            "SCHEDULE_CHANGE",
            "BOOKING_CONFIRMED",
            "WAITLIST_OFFER",
            "MEMBERSHIP_EXPIRING",
            "FREEZE_STATUS",
            "SYSTEM",
        ),
        nullable=False,
    )
    title = Column(String(150), nullable=False)
    message = Column(Text, nullable=False)
    is_read = Column(IntBool(), default=0, nullable=False)
    read_at = Column(IsoDateTimeStr(), nullable=True)
    created_at = Column(IsoDateTimeStr(), nullable=False)

    user = relationship("User")

class SitePage(Base):
    __tablename__ = "site_pages"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String(100), unique=True, nullable=False)
    title = Column(String(150), nullable=False)
    content_html = Column(Text, nullable=False)
    meta_description = Column(Text, nullable=True)
    is_published = Column(IntBool(), default=1, nullable=False)
    updated_by_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    updated_at = Column(IsoDateTimeStr(), nullable=False)

class SiteNews(Base):
    __tablename__ = "site_news"

    id = Column(Integer, primary_key=True, index=True)
    club_id = Column(Integer, ForeignKey("clubs.id", ondelete="CASCADE"), nullable=True)
    title = Column(String(200), nullable=False)
    slug = Column(String(150), unique=True, nullable=False)
    excerpt = Column(Text, nullable=True)
    body_html = Column(Text, nullable=False)
    cover_image_url = Column(String(500), nullable=True)
    is_published = Column(IntBool(), default=1, nullable=False)
    published_at = Column(IsoDateTimeStr(), nullable=False)
    created_at = Column(IsoDateTimeStr(), nullable=False)

    club = relationship("Club")
