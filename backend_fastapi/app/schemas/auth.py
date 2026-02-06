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
    recaptcha_token: Optional[str] = None # Optional for password reset too?
