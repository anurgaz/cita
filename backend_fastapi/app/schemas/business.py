from pydantic import BaseModel
from typing import Optional

class BusinessBase(BaseModel):
    name: str
    description: Optional[str] = None
    phone: str
    email: str
    address: str
    telegram_chat_id: Optional[str] = None

class BusinessCreate(BusinessBase):
    slug: str

class BusinessUpdate(BusinessBase):
    slug: Optional[str] = None
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None

class Business(BusinessBase):
    id: str
    slug: str
    
    class Config:
        from_attributes = True
