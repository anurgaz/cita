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
            f"📱 Ваш кабинет: https://{settings.DOMAIN}/my/{business.slug}\n"
            f"🔗 Ссылка для клиентов: https://{settings.DOMAIN}/{business.slug}"
        )
        result["steps"].append({"step": "format_message", "ok": True, "message": msg})

    except Exception as e:
        import traceback
        result["error"] = str(e)
        result["traceback"] = traceback.format_exc()

    return result

@router.post("/set-webhook")
async def set_telegram_webhook():
    """
    Set the Telegram webhook URL.
    Call this once after deployment to register the webhook with Telegram.
    """
    import httpx

    webhook_url = f"https://{settings.DOMAIN}/api/v1/telegram/webhook"

    async with httpx.AsyncClient() as client:
        try:
            # First, get current webhook info
            info_resp = await client.get(f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/getWebhookInfo")
            current_info = info_resp.json()

            # Set the new webhook
            resp = await client.post(
                f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/setWebhook",
                json={"url": webhook_url}
            )
            result = resp.json()

            return {
                "current_webhook": current_info,
                "set_result": result,
                "new_url": webhook_url
            }
        except Exception as e:
            return {"error": str(e)}


@router.get("/webhook-info")
async def get_webhook_info():
    """
    Get current Telegram webhook info.
    """
    import httpx

    async with httpx.AsyncClient() as client:
        try:
            resp = await client.get(f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/getWebhookInfo")
            return resp.json()
        except Exception as e:
            return {"error": str(e)}


@router.get("/subscriptions/{business_id}")
async def get_business_subscriptions(business_id: str, db: AsyncSession = Depends(get_db)):
    """
    Check if a business has Telegram subscriptions.
    """
    from app.models.notification import Subscription, SubscriptionContextType

    # Check business exists and has telegram_chat_id
    stmt = select(Business).where(Business.id == business_id)
    res = await db.execute(stmt)
    business = res.scalars().first()

    if not business:
        return {"error": "Business not found", "business_id": business_id}

    # Find subscriptions
    sub_stmt = select(Subscription).where(
        Subscription.context_type == SubscriptionContextType.PROVIDER_BUSINESS,
        Subscription.context_ref == business_id
    )
    sub_res = await db.execute(sub_stmt)
    subs = list(sub_res.scalars().all())

    return {
        "business_id": business_id,
        "business_name": business.name,
        "business_telegram_chat_id": business.telegram_chat_id,
        "subscriptions": [
            {
                "id": s.id,
                "telegram_chat_id": s.telegram_chat_id,
                "is_active": s.is_active,
                "channel": str(s.channel)
            }
            for s in subs
        ],
        "has_active_subscription": any(s.is_active for s in subs)
    }


@router.post("/fix-schedule/{business_id}")
async def fix_schedule(business_id: str, db: AsyncSession = Depends(get_db)):
    """
    Create default schedules for a business and all its masters.
    """
    from app.models.catalog import Schedule, Master

    # Check business exists
    stmt = select(Business).where(Business.id == business_id)
    res = await db.execute(stmt)
    business = res.scalars().first()

    if not business:
        return {"error": "Business not found"}

    created = {"business": [], "masters": {}}

    # 1. Create business-level schedules if missing
    schedule_stmt = select(Schedule).where(
        Schedule.business_id == business_id,
        Schedule.master_id.is_(None)
    )
    schedule_res = await db.execute(schedule_stmt)
    existing_business = schedule_res.scalars().all()

    if not existing_business:
        for day in range(7):
            is_active = day < 5  # Mon-Fri active
            schedule = Schedule(
                business_id=business_id,
                master_id=None,
                day_of_week=day,
                start_time="09:00",
                end_time="18:00",
                break_start_time="13:00",
                break_end_time="14:00",
                is_active=is_active
            )
            db.add(schedule)
            created["business"].append(day)

    # 2. Get all masters for this business
    masters_stmt = select(Master).where(Master.business_id == business_id)
    masters_res = await db.execute(masters_stmt)
    masters = masters_res.scalars().all()

    # 3. Create schedules for each master if missing
    for master in masters:
        master_schedule_stmt = select(Schedule).where(
            Schedule.business_id == business_id,
            Schedule.master_id == master.id
        )
        master_schedule_res = await db.execute(master_schedule_stmt)
        existing_master = master_schedule_res.scalars().all()

        if not existing_master:
            for day in range(7):
                is_active = day < 5
                schedule = Schedule(
                    business_id=business_id,
                    master_id=master.id,
                    day_of_week=day,
                    start_time="09:00",
                    end_time="18:00",
                    break_start_time="13:00",
                    break_end_time="14:00",
                    is_active=is_active
                )
                db.add(schedule)
            created["masters"][master.name] = 7

    await db.commit()

    return {
        "message": "Created schedules",
        "business_schedules": len(created["business"]),
        "master_schedules": created["masters"]
    }
