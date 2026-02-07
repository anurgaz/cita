from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import datetime
from uuid import UUID

# --- Base Models ---

class ServiceBase(BaseModel):
    id: str
    name: str
    duration: int
    price: float
    description: Optional[str] = None

class MasterBase(BaseModel):
    id: str
    name: str

class CategoryBase(BaseModel):
    id: str
    name: str

class BusinessBase(BaseModel):
    id: str
    slug: str
    name: str
    description: Optional[str] = None
    address: str
    phone: str
    # public APIs might not expose email or telegram_chat_id usually, but keeping it simple for now

# --- Response Models ---

class ServiceResponse(ServiceBase):
    category_id: Optional[str] = None
    pass

class MasterResponse(MasterBase):
    pass

class CategoryResponse(CategoryBase):
    pass

class BusinessPublicResponse(BusinessBase):
    pass

# --- Composite Responses ---

class BusinessFullResponse(BusinessPublicResponse):
    categories: List[CategoryResponse] = []
    services: List[ServiceResponse] = []
    masters: List[MasterResponse] = []

# --- Booking Schemas ---

class BookingCreate(BaseModel):
    service_id: str
    master_id: str
    recaptcha_token: Optional[str] = None # 'any' handled in logic, but API expects specific or we handle 'any' string? 
                   # Better to handle 'any' logic on frontend or specific endpoint logic. 
                   # For clean API, let's assume strict UUID here and 'any' logic resolves before calling this, 
                   # OR allow 'any' string. Let's stick to UUID for strictness.
    date: datetime.date
    time: str # "HH:MM"
    
    # Contact Info (Client)
    first_name: str
    phone: str
    notes: Optional[str] = None

class BookingResponse(BaseModel):
    id: str
    status: str
    start_at: datetime.datetime
    end_at: datetime.datetime
    telegram_url: Optional[str] = None  # URL for client to subscribe to notifications
