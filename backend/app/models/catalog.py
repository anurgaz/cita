from sqlalchemy import String, Integer, Float, ForeignKey, Boolean, Table, Column, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from typing import List, Optional
import uuid
from .base import Base

# Association Table for Many-to-Many
master_services = Table(
    "master_services_association",
    Base.metadata,
    Column("master_id", ForeignKey("masters.id"), primary_key=True),
    Column("service_id", ForeignKey("services.id"), primary_key=True),
)

class Category(Base):
    __tablename__ = "categories"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String)
    
    business_id: Mapped[str] = mapped_column(ForeignKey("businesses.id"))
    business: Mapped["Business"] = relationship(back_populates="categories")
    
    services: Mapped[List["Service"]] = relationship(back_populates="category")


class Service(Base):
    __tablename__ = "services"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String)
    duration: Mapped[int] = mapped_column(Integer) # minutes
    price: Mapped[float] = mapped_column(Float)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    business_id: Mapped[str] = mapped_column(ForeignKey("businesses.id"))
    business: Mapped["Business"] = relationship(back_populates="services")

    category_id: Mapped[Optional[str]] = mapped_column(ForeignKey("categories.id"), nullable=True)
    category: Mapped[Optional["Category"]] = relationship(back_populates="services")

    masters: Mapped[List["Master"]] = relationship(secondary=master_services, back_populates="services")
    bookings: Mapped[List["Booking"]] = relationship(back_populates="service")


class Master(Base):
    __tablename__ = "masters"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String)
    
    business_id: Mapped[str] = mapped_column(ForeignKey("businesses.id"))
    business: Mapped["Business"] = relationship(back_populates="masters")

    # M2M
    services: Mapped[List["Service"]] = relationship(secondary=master_services, back_populates="masters")
    
    schedules: Mapped[List["Schedule"]] = relationship(back_populates="master", cascade="all, delete-orphan")
    bookings: Mapped[List["Booking"]] = relationship(back_populates="master")


class Schedule(Base):
    __tablename__ = "schedules"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    day_of_week: Mapped[int] = mapped_column(Integer) # 0-6
    start_time: Mapped[str] = mapped_column(String) # "09:00" - Keep string for simplicity or Time type
    end_time: Mapped[str] = mapped_column(String)   # "18:00"
    
    break_start_time: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    break_end_time: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    business_id: Mapped[str] = mapped_column(ForeignKey("businesses.id"))
    
    master_id: Mapped[Optional[str]] = mapped_column(ForeignKey("masters.id"), nullable=True)
    master: Mapped[Optional["Master"]] = relationship(back_populates="schedules")
