from fastapi import APIRouter
from app.api.v1.endpoints import public, auth, services, masters, bookings, categories, business, schedule, analytics, location, telegram_webhook, reschedule, superadmin

api_router = APIRouter()

api_router.include_router(public.router, prefix="/public", tags=["public"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(services.router, prefix="/services", tags=["services"])
api_router.include_router(masters.router, prefix="/masters", tags=["masters"])
api_router.include_router(bookings.router, prefix="/bookings", tags=["bookings"])
api_router.include_router(categories.router, prefix="/categories", tags=["categories"])
api_router.include_router(business.router, prefix="/business", tags=["business"])
api_router.include_router(schedule.router, prefix="/schedule", tags=["schedule"])
api_router.include_router(analytics.router, prefix="/analytics", tags=["analytics"])
api_router.include_router(location.router, prefix="/location", tags=["location"])
api_router.include_router(telegram_webhook.router, prefix="/telegram", tags=["telegram"])
api_router.include_router(reschedule.router, prefix="/reschedule", tags=["reschedule"])
api_router.include_router(superadmin.router, prefix="/superadmin", tags=["superadmin"])
