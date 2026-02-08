from fastapi import APIRouter, Request, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import logging

from app.db.session import get_db
from app.services.telegram_handler import TelegramHandler
from app.services.telegram_bot import bot_service
from app.core.config import settings
from app.models.auth import Business

logger = logging.getLogger(__name__)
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

    logger.info(f"[Webhook] Received update: {update}")

    handler = TelegramHandler(db)
    await handler.handle_update(update)

    return {"ok": True}

@router.get("/debug/{business_id}")
async def debug_telegram(business_id: str, db: AsyncSession = Depends(get_db)):
    """
    Debug endpoint to test telegram integration.
    """
    result = {"business_id": business_id, "steps": []}

    # 1. Check business exists
    stmt = select(Business).where(Business.id == business_id)
    res = await db.execute(stmt)
    business = res.scalars().first()

    if business:
        result["steps"].append({"step": "find_business", "ok": True, "name": business.name, "slug": business.slug})
    else:
        result["steps"].append({"step": "find_business", "ok": False, "error": "Business not found"})
        return result

    # 2. Check bot token
    result["steps"].append({"step": "bot_token", "ok": bool(settings.TELEGRAM_BOT_TOKEN), "token_prefix": settings.TELEGRAM_BOT_TOKEN[:20] + "..."})

    # 3. Try to get bot info
    import httpx
    async with httpx.AsyncClient() as client:
        try:
            resp = await client.get(f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/getMe")
            data = resp.json()
            result["steps"].append({"step": "bot_getMe", "ok": data.get("ok"), "username": data.get("result", {}).get("username")})
        except Exception as e:
            result["steps"].append({"step": "bot_getMe", "ok": False, "error": str(e)})

    return result
