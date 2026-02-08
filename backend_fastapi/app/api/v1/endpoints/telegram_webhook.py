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

@router.post("/test-handler/{business_id}")
async def test_handler(business_id: str, db: AsyncSession = Depends(get_db)):
    """
    Test the full handler flow for a provider subscription.
    """
    from app.models.notification import Subscription, SubscriptionContextType, SubscriptionChannel

    result = {"business_id": business_id, "steps": []}
    fake_chat_id = "TEST_CHAT_123"

    try:
        # 1. Find business
        stmt = select(Business).where(Business.id == business_id)
        res = await db.execute(stmt)
        business = res.scalars().first()

        if not business:
            result["steps"].append({"step": "find_business", "ok": False, "error": "Not found"})
            return result

        result["steps"].append({"step": "find_business", "ok": True, "name": business.name})

        # 2. Test subscription query
        sub_stmt = select(Subscription).where(
            Subscription.telegram_chat_id == fake_chat_id,
            Subscription.context_type == SubscriptionContextType.PROVIDER_BUSINESS,
            Subscription.context_ref == business.id
        )
        sub_res = await db.execute(sub_stmt)
        subscription = sub_res.scalars().first()
        result["steps"].append({"step": "query_subscription", "ok": True, "exists": subscription is not None})

        # 3. Test message format
        msg = (
            f"✅ Уведомления для *{business.name}* подключены!\n\n"
            f"📱 Ваш кабинет: https://cita.kz/my/{business.slug}\n"
            f"🔗 Ссылка для клиентов: https://cita.kz/{business.slug}"
        )
        result["steps"].append({"step": "format_message", "ok": True, "message": msg})

    except Exception as e:
        import traceback
        result["error"] = str(e)
        result["traceback"] = traceback.format_exc()

    return result
