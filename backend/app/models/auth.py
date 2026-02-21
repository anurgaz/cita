from sqlalchemy import String, ForeignKey, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from typing import List, Optional
from datetime import datetime
import uuid
from .base import Base

class Business(Base):
    __tablename__ = "businesses"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    slug: Mapped[str] = mapped_column(String, unique=True, index=True)
    name: Mapped[str] = mapped_column(String)
    description: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    phone: Mapped[str] = mapped_column(String)
    email: Mapped[str] = mapped_column(String)
    address: Mapped[str] = mapped_column(String)
    telegram_chat_id: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    # Relations
    users: Mapped[List["User"]] = relationship(back_populates="business", cascade="all, delete-orphan")
    services: Mapped[List["Service"]] = relationship(back_populates="business", cascade="all, delete-orphan")
    categories: Mapped[List["Category"]] = relationship(back_populates="business", cascade="all, delete-orphan")
    masters: Mapped[List["Master"]] = relationship(back_populates="business", cascade="all, delete-orphan")
    clients: Mapped[List["Client"]] = relationship(back_populates="business", cascade="all, delete-orphan")
    bookings: Mapped[List["Booking"]] = relationship(back_populates="business", cascade="all, delete-orphan")


class User(Base):
    """
    Replaces the old 'Admin' model.
    Represents a staff member with access to the admin panel.
    """
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    email: Mapped[str] = mapped_column(String, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String)
    full_name: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    telegram_id: Mapped[Optional[str]] = mapped_column(String, unique=True, nullable=True, index=True)
    
    role: Mapped[str] = mapped_column(String, default="ADMIN") # OWNER, ADMIN, STAFF, CUSTOMER

    business_id: Mapped[Optional[str]] = mapped_column(ForeignKey("businesses.id"))
    business: Mapped[Optional["Business"]] = relationship(back_populates="users")
