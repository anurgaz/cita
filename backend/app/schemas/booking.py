from pydantic import BaseModel, computed_field
from typing import Optional
from datetime import date as date_type, datetime
from .service import Service

class MasterSimple(BaseModel):
    """Simplified master for booking responses (without services to avoid lazy loading)."""
    id: str
    name: str
    business_id: str

    class Config:
        from_attributes = True

class BookingBase(BaseModel):
    first_name: str
    phone: str
    notes: Optional[str] = None
    date: date_type
    time: str
    service_id: str
    master_id: str

class BookingCreate(BookingBase):
    pass

class BookingUpdate(BaseModel):
    status: Optional[str] = None
    first_name: Optional[str] = None
    phone: Optional[str] = None
    notes: Optional[str] = None

class Booking(BaseModel):
    id: str
    first_name: str
    phone: str
    notes: Optional[str] = None
    start_at: datetime
    end_at: datetime
    status: str
    business_id: str
    service_id: str
    master_id: str
    service: Service
    master: MasterSimple
    price_snapshot: Optional[float] = None

    @computed_field
    @property
    def date(self) -> date_type:
        return self.start_at.date()

    @computed_field
    @property
    def time(self) -> str:
        return self.start_at.strftime("%H:%M")

    class Config:
        from_attributes = True
