from sqlalchemy import String, DateTime, ForeignKey, Text, Enum, Float
from sqlalchemy.orm import Mapped, mapped_column, relationship
import uuid
import enum
from datetime import datetime
from typing import Optional
from .base import Base

class BookingStatus(str, enum.Enum):
    pending = "pending"
    confirmed = "confirmed"
    cancelled = "cancelled"
    completed = "completed"
    rejected = "rejected"

class RescheduleStatus(str, enum.Enum):
    PENDING = "PENDING"
    ACCEPTED = "ACCEPTED"
    DECLINED = "DECLINED"
    EXPIRED = "EXPIRED"

class Client(Base):
    __tablename__ = "clients"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    phone: Mapped[str] = mapped_column(String, index=True)
    first_name: Mapped[str] = mapped_column(String)
    last_name: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    business_id: Mapped[str] = mapped_column(ForeignKey("businesses.id"))
    business: Mapped["Business"] = relationship(back_populates="clients")

class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    
    first_name: Mapped[str] = mapped_column(String)
    phone: Mapped[str] = mapped_column(String)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    start_at: Mapped[datetime] = mapped_column(DateTime(timezone=False)) # UTC or naive
    end_at: Mapped[datetime] = mapped_column(DateTime(timezone=False))
    
    # Store explicit date/time strings for frontend compatibility if needed, or derive
    # Legacy used `date` (datetime) and `time` (string). 
    # Let's rely on properties or additional helpers.
    # We will compute these or store them if we want exact 1:1 legacy match.
    # For now, start_at/end_at is standard.
    
    status: Mapped[BookingStatus] = mapped_column(Enum(BookingStatus), default=BookingStatus.pending)
    price_snapshot: Mapped[float] = mapped_column(Float, default=0.0) # To freeze price at booking time
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    business_id: Mapped[str] = mapped_column(ForeignKey("businesses.id"))
    business: Mapped["Business"] = relationship(back_populates="bookings")
    
    service_id: Mapped[str] = mapped_column(ForeignKey("services.id"))
    service: Mapped["Service"] = relationship(back_populates="bookings")
    
    master_id: Mapped[str] = mapped_column(ForeignKey("masters.id"))
    master: Mapped["Master"] = relationship(back_populates="bookings")

    client_id: Mapped[Optional[str]] = mapped_column(ForeignKey("clients.id"), nullable=True)
    
    # Reschedule proposals
    reschedule_proposals: Mapped[list["RescheduleProposal"]] = relationship(back_populates="booking", cascade="all, delete-orphan")


class RescheduleProposal(Base):
    __tablename__ = "reschedule_proposals"
    
    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    
    booking_id: Mapped[str] = mapped_column(ForeignKey("bookings.id"))
    booking: Mapped["Booking"] = relationship(back_populates="reschedule_proposals")
    
    old_date: Mapped[datetime] = mapped_column(DateTime) # Store as datetime
    old_time: Mapped[str] = mapped_column(String)
    
    proposed_date: Mapped[datetime] = mapped_column(DateTime)
    proposed_time: Mapped[str] = mapped_column(String)
    
    proposed_by: Mapped[str] = mapped_column(String) # PROVIDER_WEB, PROVIDER_BOT, CLIENT
    status: Mapped[RescheduleStatus] = mapped_column(Enum(RescheduleStatus), default=RescheduleStatus.PENDING)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    expires_at: Mapped[datetime] = mapped_column(DateTime)
from sqlalchemy import Float
