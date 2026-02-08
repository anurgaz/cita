import httpx
from app.core.config import settings
from fastapi import HTTPException

class RecaptchaService:
    @staticmethod
    async def verify(token: str):
        """
        Verify reCAPTCHA token.
        """
        if not token:
             # In development, we might want to skip if no token provided? 
             # Or strictly enforce. User request implies enforcement.
             # However, for testing I might want to allow empty if key is not set.
             if not settings.RECAPTCHA_SECRET_KEY:
                 return True
             raise HTTPException(status_code=400, detail="reCAPTCHA token missing")

        if not settings.RECAPTCHA_SECRET_KEY:
            return True

        async with httpx.AsyncClient() as client:
            try:
                response = await client.post(
                    "https://www.google.com/recaptcha/api/siteverify",
                    data={
                        "secret": settings.RECAPTCHA_SECRET_KEY,
                        "response": token
                    }
                )
                result = response.json()
                
                if not result.get("success"):
                     # Log error codes? result.get("error-codes")
                     raise HTTPException(status_code=400, detail="Invalid reCAPTCHA")
                     
                return True
            except httpx.HTTPError:
                raise HTTPException(status_code=502, detail="Failed to verify reCAPTCHA")

recaptcha_service = RecaptchaService()
