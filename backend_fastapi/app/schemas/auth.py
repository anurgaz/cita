from pydantic import BaseModel, EmailStr
from typing import Optional

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    first_name: str
    last_name: Optional[str] = None
    business_name: str
    business_slug: str
    phone: str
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
