from pydantic import BaseModel, EmailStr
from typing import Optional

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None

class RegisterServicePayload(BaseModel):
    name: str
    description: Optional[str] = None
    duration: int = 30
    price: float = 0
    executors: list[str] = []
    category: Optional[str] = None  # Category name to link service to

class RegisterMasterPayload(BaseModel):
    name: str
    specialties: list[str] = []

class RegisterCategoryPayload(BaseModel):
    name: str

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    first_name: str
    last_name: Optional[str] = None
    business_name: str
    business_slug: str
    phone: str
    address: str
    categories: list[RegisterCategoryPayload] = []  # Categories must be created first
    services: list[RegisterServicePayload] = []
    masters: list[RegisterMasterPayload] = []
    recaptcha_token: Optional[str] = None

class PasswordResetRequest(BaseModel):
    phone: str
    recaptcha_token: Optional[str] = None 

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class AdminUser(BaseModel):
    id: str
    email: EmailStr
    name: str 
    business_id: str
    business_slug: Optional[str] = None

class LoginResponse(BaseModel):
    token: str
    admin: AdminUser

class RegisterResponse(BaseModel):
    token: str
    admin: AdminUser
    business: dict 
    bookingUrl: str
