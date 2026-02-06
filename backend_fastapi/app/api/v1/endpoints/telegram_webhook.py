from fastapi import APIRouter, Request, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import get_db
from app.services.telegram_handler import TelegramHandler
from app.core.config import settings

router = APIRouter()

@router.post("/webhook")
async def telegram_webhook(request: Request, db: AsyncSession = Depends(get_db)):
    """
    Receive updates from Telegram.
    """
    try:
        update = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON")
    
    # Process update in background or verify secret token?
    # For now, simplistic processing.
    # In production, check X-Telegram-Bot-Api-Secret-Token if configured.
    
    handler = TelegramHandler(db)
    await handler.handle_update(update)
    
    return {"ok": True}
