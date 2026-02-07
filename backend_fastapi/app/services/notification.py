from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Any
from app.models.booking import Booking
from app.models.notification import Subscription, SubscriptionContextType, SubscriptionChannel
from app.services.telegram_bot import bot_service
from app.models.auth import Business
import logging

logger = logging.getLogger(__name__)

class NotificationService:
    @staticmethod
    async def notify_provider_new_booking(db: AsyncSession, booking: Booking):
        """
        Notify the provider (business owner) about a new booking.
        """
        # Find subscription for the business
        stmt = select(Subscription).where(
            Subscription.context_type == SubscriptionContextType.PROVIDER_BUSINESS,
            Subscription.context_ref == booking.business_id,
            Subscription.is_active == True,
            Subscription.channel == SubscriptionChannel.TELEGRAM
        )
        result = await db.execute(stmt)
        sub = result.scalars().first()
        
        if not sub:
            return

        # Format message
        # Emojis: 🆕
        text = (
            f"🆕 *Новая запись!*\n\n"
            f"👤 *Клиент:* {booking.first_name}\n"
            f"📱 *Телефон:* {booking.phone}\n"
            f"💇 *Услуга:* {booking.service.name}\n"
            f"📅 *Дата:* {booking.start_at.strftime('%d.%m.%Y')}\n"
            f"⏰ *Время:* {booking.start_at.strftime('%H:%M')}\n"
            f"📝 *Комментарий:* {booking.notes or 'Нет'}"
        )
        
        # Inline buttons
        keyboard = [
            [
                {"text": "✅ Подтвердить", "callback_data": f"confirm_{booking.id}"},
                {"text": "❌ Отклонить", "callback_data": f"reject_{booking.id}"}
            ],
            [
                {"text": "🔄 Перенести", "callback_data": f"reschedule_{booking.id}"}
            ]
        ]
        
        await bot_service.send_message(sub.telegram_chat_id, text, keyboard)

    @staticmethod
    async def notify_client_booking_status(db: AsyncSession, booking: Booking):
        """
        Notify the client about booking status change.
        """
        # Check if client is subscribed (by phone)
        # Note: We might need to look up by client_id if we have it, or phone.
        # Legacy used phone context.
        
        stmt = select(Subscription).where(
            Subscription.context_type == SubscriptionContextType.CLIENT_PHONE,
            Subscription.context_ref == booking.phone, # Assuming normalized
            Subscription.is_active == True
        )
        result = await db.execute(stmt)
        sub = result.scalars().first()
        
        if not sub:
            return

        status_map = {
            "confirmed": "✅ Запись ПОДТВЕРЖДЕНА",
            "cancelled": "❌ Запись ОТМЕНЕНА",
            "completed": "🏁 Запись ЗАВЕРШЕНА"
        }

        if booking.status not in status_map:
            return

        if booking.status == "confirmed":
            address = booking.business.address or "Адрес уточняйте у мастера"
            text = (
                f"{status_map[booking.status]}\n\n"
                f"🏢 *{booking.business.name}*\n"
                f"📅 *Дата:* {booking.start_at.strftime('%d.%m.%Y')}\n"
                f"⏰ *Время:* {booking.start_at.strftime('%H:%M')}\n"
                f"💇 *Услуга:* {booking.service.name}\n"
                f"📍 *Адрес:* {address}\n\n"
                f"Ждем вас!"
            )
        else:
            text = (
                f"{status_map[booking.status]}\n\n"
                f"🏢 *{booking.business.name}*\n"
                f"📅 *Дата:* {booking.start_at.strftime('%d.%m.%Y')}\n"
                f"⏰ *Время:* {booking.start_at.strftime('%H:%M')}\n"
                f"💇 *Услуга:* {booking.service.name}"
            )
        
        await bot_service.send_message(sub.telegram_chat_id, text)

    @staticmethod
    async def notify_client_reschedule_proposal(db: AsyncSession, proposal: Any):
        """
        Notify client about reschedule proposal.
        """
        # Load booking to get phone/service/business
        # Assuming proposal.booking is loaded or we load it
        booking = proposal.booking 
        
        stmt = select(Subscription).where(
            Subscription.context_type == SubscriptionContextType.CLIENT_PHONE,
            Subscription.context_ref == booking.phone,
            Subscription.is_active == True
        )
        result = await db.execute(stmt)
        sub = result.scalars().first()
        
        if not sub:
            return

        text = (
            f"🔄 *Предложение о переносе*\n\n"
            f"Мастер предлагает перенести запись:\n"
            f"❌ *Было:* {booking.start_at.strftime('%d.%m %H:%M')}\n"
            f"✅ *Предложено:* {proposal.proposed_date.strftime('%d.%m')} в {proposal.proposed_time}\n"
            f"💇 *Услуга:* {booking.service.name}\n\n"
            f"Вам подходит это время?"
        )
        
        keyboard = [
            [
                {"text": "✅ Подтвердить", "callback_data": f"ra_{proposal.id}"},
                {"text": "❌ Отклонить", "callback_data": f"rd_{proposal.id}"}
            ]
        ]
        
        await bot_service.send_message(sub.telegram_chat_id, text, keyboard)

    @staticmethod
    async def notify_provider_reschedule_result(db: AsyncSession, proposal: Any, is_accepted: bool):
        """
        Notify provider about client decision.
        """
        booking = proposal.booking
        stmt = select(Subscription).where(
            Subscription.context_type == SubscriptionContextType.PROVIDER_BUSINESS,
            Subscription.context_ref == booking.business_id,
            Subscription.is_active == True
        )
        result = await db.execute(stmt)
        sub = result.scalars().first()
        
        if not sub:
            return
            
        status_text = "✅ Клиент ПОДТВЕРДИЛ перенос" if is_accepted else "❌ Клиент ОТКЛОНИЛ перенос"
        
        text = (
            f"{status_text}\n\n"
            f"👤 *Клиент:* {booking.first_name}\n"
            f"📅 *Новое время:* {proposal.proposed_date.strftime('%d.%m')} {proposal.proposed_time}" if is_accepted else status_text
        )
        
        await bot_service.send_message(sub.telegram_chat_id, text)

notification_service = NotificationService()
