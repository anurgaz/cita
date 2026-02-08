from pydantic import BaseModel, Field, ConfigDict
from typing import Optional

class BusinessBase(BaseModel):
    name: str
    description: Optional[str] = None
    phone: str
    email: str
    address: str

class BusinessCreate(BusinessBase):
    slug: str

class BusinessUpdate(BaseModel):
    slug: Optional[str] = None
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    description: Optional[str] = None

class Business(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: str
    slug: str
    name: str
    description: Optional[str] = None
    phone: str
    email: str
    address: str
    telegramChatId: Optional[str] = Field(None, validation_alias="telegram_chat_id")
