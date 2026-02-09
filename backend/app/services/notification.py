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
        logger.info(f"[Notification] Notifying provider for booking {booking.id}, business_id={booking.business_id}")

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
            logger.warning(f"[Notification] No active Telegram subscription found for business {booking.business_id}")
            return

        logger.info(f"[Notification] Found subscription, chat_id={sub.telegram_chat_id}")

        # Format message
        master_name = booking.master.name if booking.master else "Не указан"
        price = int(booking.price_snapshot) if booking.price_snapshot else (booking.service.price if booking.service else 0)

        text = (
            f"🆕 *Новая заявка на запись!*\n\n"
            f"👤 *Клиент:* {booking.first_name}\n"
            f"📱 *Телефон:* {booking.phone}\n"
            f"💇 *Услуга:* {booking.service.name}\n"
            f"👨‍💼 *Мастер:* {master_name}\n"
            f"📅 *Дата:* {booking.start_at.strftime('%d.%m.%Y')}\n"
            f"⏰ *Время:* {booking.start_at.strftime('%H:%M')}\n"
            f"💰 *Цена:* {price} ₸\n"
            f"{f'📝 *Комментарий:* {booking.notes}' if booking.notes else ''}\n\n"
            f"Подтвердите или отклоните запись:"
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

        try:
            result = await bot_service.send_message(sub.telegram_chat_id, text, keyboard)
            if result:
                logger.info(f"[Notification] Message sent successfully to {sub.telegram_chat_id}")
            else:
                logger.error(f"[Notification] Failed to send message to {sub.telegram_chat_id}")
        except Exception as e:
            logger.error(f"[Notification] Exception sending message: {e}", exc_info=True)

    @staticmethod
    async def notify_client_booking_status(db: AsyncSession, booking: Booking):
        """
        Notify the client about booking status change.
        """
        logger.info(f"[Notification] Notifying client about status change, booking={booking.id}, phone={booking.phone}")

        sub = None

        # 1. First try to find by CLIENT_BOOKING (most reliable)
        booking_stmt = select(Subscription).where(
            Subscription.context_type == SubscriptionContextType.CLIENT_BOOKING,
            Subscription.context_ref == booking.id,
            Subscription.is_active == True
        )
        result = await db.execute(booking_stmt)
        sub = result.scalars().first()

        if sub:
            logger.info(f"[Notification] Found CLIENT_BOOKING subscription, chat_id={sub.telegram_chat_id}")

        # 2. If not found, try by phone variants
        if not sub:
            phone = booking.phone
            # Normalize: strip non-digits, handle 8 vs 7 prefix
            digits = ''.join(c for c in phone if c.isdigit())
            if digits.startswith('8') and len(digits) == 11:
                digits = '7' + digits[1:]

            phone_variants = set()
            phone_variants.add(phone)  # Original
            phone_variants.add(digits)  # Just digits (e.g., 77012345678)
            phone_variants.add('+' + digits)  # With + (e.g., +77012345678)
            if phone.startswith('+'):
                phone_variants.add(phone[1:])  # Without + if original had it

            logger.info(f"[Notification] Searching for phone variants: {phone_variants}")

            from sqlalchemy import or_
            phone_stmt = select(Subscription).where(
                Subscription.context_type == SubscriptionContextType.CLIENT_PHONE,
                or_(*[Subscription.context_ref == p for p in phone_variants]),
                Subscription.is_active == True
            )
            result = await db.execute(phone_stmt)
            sub = result.scalars().first()

            if sub:
                logger.info(f"[Notification] Found CLIENT_PHONE subscription, chat_id={sub.telegram_chat_id}")

        if not sub:
            logger.warning(f"[Notification] No subscription found for booking {booking.id}")
            return

        status_map = {
            "confirmed": "✅ Запись ПОДТВЕРЖДЕНА",
            "cancelled": "❌ Запись ОТМЕНЕНА",
            "completed": "🏁 Запись ЗАВЕРШЕНА"
        }

        if booking.status not in status_map:
            return

        master_name = booking.master.name if booking.master else "Мастер"

        if booking.status == "confirmed":
            address = booking.business.address or "Адрес уточняйте у мастера"
            text = (
                f"{status_map[booking.status]}\n\n"
                f"🏢 *{booking.business.name}*\n"
                f"💇 *Услуга:* {booking.service.name}\n"
                f"👨‍💼 *Мастер:* {master_name}\n"
                f"📅 *Дата:* {booking.start_at.strftime('%d.%m.%Y')}\n"
                f"⏰ *Время:* {booking.start_at.strftime('%H:%M')}\n"
                f"📍 *Адрес:* {address}\n\n"
                f"Ждем вас!"
            )
        else:
            text = (
                f"{status_map[booking.status]}\n\n"
                f"🏢 *{booking.business.name}*\n"
                f"💇 *Услуга:* {booking.service.name}\n"
                f"👨‍💼 *Мастер:* {master_name}\n"
                f"📅 *Дата:* {booking.start_at.strftime('%d.%m.%Y')}\n"
                f"⏰ *Время:* {booking.start_at.strftime('%H:%M')}\n\n"
                f"Свяжитесь с салоном для записи на другое время."
            )
        
        await bot_service.send_message(sub.telegram_chat_id, text)

    @staticmethod
    async def notify_client_reschedule_proposal(db: AsyncSession, proposal: Any) -> bool:
        """
        Notify client about reschedule proposal.
        Returns True if notification was sent, False otherwise.
        """
        booking = proposal.booking
        logger.info(f"[Notification] Notifying client about reschedule proposal {proposal.id}, booking_id={booking.id}, phone={booking.phone}")

        sub = None

        # 1. First try to find by CLIENT_BOOKING (most reliable)
        booking_stmt = select(Subscription).where(
            Subscription.context_type == SubscriptionContextType.CLIENT_BOOKING,
            Subscription.context_ref == booking.id,
            Subscription.is_active == True
        )
        result = await db.execute(booking_stmt)
        sub = result.scalars().first()

        if sub:
            logger.info(f"[Notification] Found CLIENT_BOOKING subscription, chat_id={sub.telegram_chat_id}")

        # 2. If not found, try by phone variants
        if not sub:
            phone = booking.phone
            # Normalize: strip non-digits, handle 8 vs 7 prefix
            digits = ''.join(c for c in phone if c.isdigit())
            if digits.startswith('8') and len(digits) == 11:
                digits = '7' + digits[1:]

            phone_variants = set()
            phone_variants.add(phone)  # Original
            phone_variants.add(digits)  # Just digits (e.g., 77012345678)
            phone_variants.add('+' + digits)  # With + (e.g., +77012345678)
            if phone.startswith('+'):
                phone_variants.add(phone[1:])  # Without + if original had it

            logger.info(f"[Notification] Searching for phone variants: {phone_variants}")

            from sqlalchemy import or_
            phone_stmt = select(Subscription).where(
                Subscription.context_type == SubscriptionContextType.CLIENT_PHONE,
                or_(*[Subscription.context_ref == p for p in phone_variants]),
                Subscription.is_active == True
            )
            result = await db.execute(phone_stmt)
            sub = result.scalars().first()

            if sub:
                logger.info(f"[Notification] Found CLIENT_PHONE subscription, chat_id={sub.telegram_chat_id}")

        if not sub:
            logger.warning(f"[Notification] No subscription found for booking {booking.id}")
            return False

        service_name = booking.service.name if booking.service else "Услуга"
        text = (
            f"🔄 *Предложение о переносе*\n\n"
            f"Мастер предлагает перенести запись:\n"
            f"❌ *Было:* {booking.start_at.strftime('%d.%m %H:%M')}\n"
            f"✅ *Предложено:* {proposal.proposed_date.strftime('%d.%m')} в {proposal.proposed_time}\n"
            f"💇 *Услуга:* {service_name}\n\n"
            f"Вам подходит это время?"
        )

        keyboard = [
            [
                {"text": "✅ Подтвердить", "callback_data": f"ra_{proposal.id}"},
                {"text": "❌ Отклонить", "callback_data": f"rd_{proposal.id}"}
            ]
        ]

        try:
            result = await bot_service.send_message(sub.telegram_chat_id, text, keyboard)
            if result:
                logger.info(f"[Notification] Reschedule proposal message sent to {sub.telegram_chat_id}")
                return True
            else:
                logger.error(f"[Notification] Failed to send reschedule proposal to {sub.telegram_chat_id}")
                return False
        except Exception as e:
            logger.error(f"[Notification] Exception sending reschedule proposal: {e}", exc_info=True)
            return False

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
            
        service_name = booking.service.name if booking.service else "Услуга"

        if is_accepted:
            text = (
                f"✅ *Клиент подтвердил перенос!*\n\n"
                f"👤 *Клиент:* {booking.first_name}\n"
                f"💇 *Услуга:* {service_name}\n"
                f"📅 *Новое время:* {proposal.proposed_date.strftime('%d.%m.%Y')} {proposal.proposed_time}"
            )
        else:
            text = (
                f"❌ *Клиент отклонил перенос*\n\n"
                f"👤 *Клиент:* {booking.first_name}\n"
                f"💇 *Услуга:* {service_name}\n"
                f"📅 *Предложенное время:* {proposal.proposed_date.strftime('%d.%m.%Y')} {proposal.proposed_time}\n"
                f"📅 *Осталось:* {proposal.old_date.strftime('%d.%m.%Y')} {proposal.old_time}"
            )

        await bot_service.send_message(sub.telegram_chat_id, text)

notification_service = NotificationService()
