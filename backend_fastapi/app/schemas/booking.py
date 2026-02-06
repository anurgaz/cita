from pydantic import BaseModel
from typing import Optional
from datetime import date as date_type
from .service import Service
from .master import Master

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

class BookingUpdate(BookingBase):
    status: Optional[str] = None

class Booking(BookingBase):
    id: str
    status: str
    business_id: str
    service: Service
    master: Master

    class Config:
        from_attributes = True
