import logging
import re
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from sqlalchemy.orm import selectinload
from app.models.notification import Subscription, SubscriptionContextType, SubscriptionChannel
from app.models.booking import Booking, RescheduleProposal, RescheduleStatus
from app.models.auth import Business
from app.models.catalog import Schedule
from app.services.telegram_bot import bot_service
from datetime import datetime, timedelta
import uuid

logger = logging.getLogger(__name__)

class TelegramHandler:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def handle_update(self, update: dict):
        """
        Main entry point for handling Telegram updates.
        """
        logger.info(f"[TG] Received update: {update}")
        chat_id = None
        try:
            if "message" in update:
                chat_id = str(update["message"].get("chat", {}).get("id"))
                await self._handle_message(update["message"])
            elif "callback_query" in update:
                chat_id = str(update["callback_query"].get("message", {}).get("chat", {}).get("id"))
                await self._handle_callback_query(update["callback_query"])
            else:
                logger.warning(f"[TG] Unknown update type: {list(update.keys())}")
        except Exception as e:
            logger.error(f"[TG] Error handling update: {e}", exc_info=True)
            # Notify user about error
            if chat_id:
                try:
                    await bot_service.send_message(chat_id, "❌ Произошла ошибка. Попробуйте позже.")
                except Exception:
                    pass

    async def _handle_message(self, message: dict):
        chat_id = str(message.get("chat", {}).get("id"))
        text = message.get("text", "")
        logger.info(f"[TG] Message from {chat_id}: {text}")

        if text.startswith("/start"):
            args = text.split(" ", 1)  # Split only once to preserve payload
            if len(args) > 1 and args[1].strip():
                # Deep link with payload
                payload = args[1].strip()
                logger.info(f"[TG] Deep link payload: {payload}")
                await self._handle_deep_link(chat_id, payload)
            else:
                # Plain /start without payload
                logger.info(f"[TG] Plain /start from {chat_id}")
                await bot_service.send_message(
                    chat_id,
                    "👋 *Привет! Это бот Cita.kz.*\n\n"
                    "Я помогу вам получать уведомления о записях.\n\n"
                    "📌 Чтобы подписаться на уведомления:\n"
                    "• Поставщики: используйте ссылку из личного кабинета\n"
                    "• Клиенты: используйте ссылку после создания записи"
                )
        else:
            # Unknown command
            logger.info(f"[TG] Unknown message from {chat_id}: {text}")

    async def _handle_deep_link(self, chat_id: str, payload: str):
        """Handle deep link payloads: provider_<phone>, client_<booking_id>, subscribe_<phone>"""
        logger.info(f"[TG] Processing deep link: {payload}")

        if payload.startswith("provider_"):
            phone = payload.replace("provider_", "", 1)
            logger.info(f"[TG] Provider link, phone: {phone}")
            await self._link_provider_by_phone(chat_id, phone)
        elif payload.startswith("client_"):
            booking_id = payload.replace("client_", "", 1)
            logger.info(f"[TG] Client link, booking_id: {booking_id}")
            await self._link_client_booking(chat_id, booking_id)
        elif payload.startswith("subscribe_"):
            phone = payload.replace("subscribe_", "", 1)
            logger.info(f"[TG] Subscribe link, phone: {phone}")
            await self._link_client_phone(chat_id, phone)
        else:
            # Unknown payload format - ALWAYS respond
            logger.warning(f"[TG] Unknown payload format: {payload}")
            await bot_service.send_message(
                chat_id,
                "❓ Неизвестная ссылка.\n\n"
                "Используйте ссылку из личного кабинета или страницы записи."
            )

    async def _link_provider_by_phone(self, chat_id: str, phone_or_slug: str):
        """Link provider by phone number or slug"""
        logger.info(f"[TG] _link_provider_by_phone: chat_id={chat_id}, phone_or_slug={phone_or_slug}")

        # Normalize - remove non-digits if it looks like a phone
        normalized = phone_or_slug.replace("+", "").replace(" ", "").replace("-", "")

        # Check if it's a phone number (all digits)
        is_phone = normalized.isdigit() and len(normalized) >= 10

        if is_phone:
            if len(normalized) == 10:
                normalized = "7" + normalized
            logger.info(f"[TG] Looks like phone: {normalized}")

            # Search by phone
            last_10 = normalized[-10:]
            stmt = select(Business).where(
                (Business.phone == normalized) |
                (Business.phone == "+" + normalized) |
                (Business.phone == last_10) |
                (Business.phone == "7" + last_10) |
                (Business.phone == "+7" + last_10) |
                (Business.slug == normalized) |
                (Business.slug == last_10)
            )
        else:
            logger.info(f"[TG] Looks like slug: {phone_or_slug}")
            # Search by slug only
            stmt = select(Business).where(Business.slug == phone_or_slug)

        result = await self.db.execute(stmt)
        business = result.scalars().first()

        if not business:
            logger.warning(f"[TG] Business not found for: {phone_or_slug}")
            await bot_service.send_message(
                chat_id,
                f"❌ Бизнес не найден.\n\n"
                "Убедитесь, что вы зарегистрировались на сайте cita.kz"
            )
            return

        logger.info(f"[TG] Found business: {business.id} - {business.name}")

        # 2. Update business telegram_chat_id
        business.telegram_chat_id = chat_id
        self.db.add(business)

        # 3. Create Subscription record
        sub_stmt = select(Subscription).where(
            Subscription.telegram_chat_id == chat_id,
            Subscription.context_type == SubscriptionContextType.PROVIDER_BUSINESS,
            Subscription.context_ref == business.id
        )
        sub_res = await self.db.execute(sub_stmt)
        subscription = sub_res.scalars().first()

        if not subscription:
            subscription = Subscription(
                telegram_chat_id=chat_id,
                context_type=SubscriptionContextType.PROVIDER_BUSINESS,
                context_ref=business.id,
                channel=SubscriptionChannel.TELEGRAM,
                is_active=True
            )
            self.db.add(subscription)
        else:
            subscription.is_active = True

        await self.db.commit()

        await bot_service.send_message(
            chat_id,
            f"✅ Уведомления для *{business.name}* подключены!\n\n"
            f"📱 Ваш кабинет: https://cita.kz/my/{business.slug}\n"
            f"🔗 Ссылка для клиентов: https://cita.kz/{business.slug}"
        )

    async def _link_client_booking(self, chat_id: str, booking_id: str):
         """Link client to their booking and subscribe for notifications"""
         logger.info(f"[TG] _link_client_booking: chat_id={chat_id}, booking_id={booking_id}")

         stmt = select(Booking).options(
             selectinload(Booking.business),
             selectinload(Booking.service),
             selectinload(Booking.master)
         ).where(Booking.id == booking_id)
         result = await self.db.execute(stmt)
         booking = result.scalars().first()

         if not booking:
             logger.warning(f"[TG] Booking not found: {booking_id}")
             await bot_service.send_message(
                 chat_id,
                 "❌ Запись не найдена.\n\n"
                 "Возможно, ссылка устарела или запись была удалена."
             )
             return

         logger.info(f"[TG] Found booking: {booking.id}, status={booking.status}")

         phone = booking.phone

         # Create subscription for PHONE
         sub_stmt = select(Subscription).where(
            Subscription.telegram_chat_id == chat_id,
            Subscription.context_type == SubscriptionContextType.CLIENT_PHONE,
            Subscription.context_ref == phone
         )
         sub_res = await self.db.execute(sub_stmt)
         sub = sub_res.scalars().first()

         if not sub:
             sub = Subscription(
                telegram_chat_id=chat_id,
                context_type=SubscriptionContextType.CLIENT_PHONE,
                context_ref=phone,
                channel=SubscriptionChannel.TELEGRAM,
                is_active=True
            )
             self.db.add(sub)
         else:
             sub.is_active = True

         await self.db.commit()

         # Build status-aware message
         service_name = booking.service.name if booking.service else "Услуга"
         master_name = booking.master.name if booking.master else "Мастер"
         date_str = booking.start_at.strftime('%d.%m.%Y')
         time_str = booking.start_at.strftime('%H:%M')

         if booking.status == "pending":
             msg = (
                 f"✅ *Вы подписались на уведомления!*\n\n"
                 f"🏢 *{booking.business.name}*\n"
                 f"💇 {service_name}\n"
                 f"👤 Мастер: {master_name}\n"
                 f"📅 {date_str} в {time_str}\n\n"
                 f"⏳ *Ожидайте подтверждение записи*\n"
                 f"Мы пришлем уведомление, когда мастер подтвердит запись."
             )
         elif booking.status == "confirmed":
             address = booking.business.address or "Адрес уточняйте у мастера"
             msg = (
                 f"✅ *Ваша запись подтверждена!*\n\n"
                 f"🏢 *{booking.business.name}*\n"
                 f"💇 {service_name}\n"
                 f"👤 Мастер: {master_name}\n"
                 f"📅 {date_str} в {time_str}\n"
                 f"📍 Адрес: {address}\n\n"
                 f"Вы будете получать уведомления об изменениях."
             )
         elif booking.status == "cancelled":
             msg = (
                 f"❌ *Запись отменена*\n\n"
                 f"К сожалению, эта запись была отменена.\n"
                 f"Вы можете записаться снова на сайте."
             )
         else:
             msg = (
                 f"✅ *Вы подписались на уведомления!*\n\n"
                 f"🏢 *{booking.business.name}*\n"
                 f"📅 {date_str} в {time_str}\n"
                 f"Статус: {booking.status}"
             )

         await bot_service.send_message(chat_id, msg)

    async def _link_client_phone(self, chat_id: str, phone: str):
         # Create subscription for PHONE directly
         # Note: Insecure if phone is not verified, but needed for 'redirect-first' flow.
         
         sub_stmt = select(Subscription).where(
            Subscription.telegram_chat_id == chat_id,
            Subscription.context_type == SubscriptionContextType.CLIENT_PHONE,
            Subscription.context_ref == phone
         )
         sub_res = await self.db.execute(sub_stmt)
         sub = sub_res.scalars().first()
         
         if not sub:
             sub = Subscription(
                telegram_chat_id=chat_id,
                context_type=SubscriptionContextType.CLIENT_PHONE,
                context_ref=phone,
                channel=SubscriptionChannel.TELEGRAM,
                is_active=True
            )
             self.db.add(sub)
         else:
             sub.is_active = True
             
         await self.db.commit()
         
         await bot_service.send_message(
             chat_id, 
             f"✅ Вы подписались на уведомления для номера: {phone}"
         )

    async def _handle_callback_query(self, callback: dict):
        cb_id = callback.get("id")
        data = callback.get("data")
        message = callback.get("message")
        chat_id = str(message.get("chat", {}).get("id"))
        
        if not data: 
            return

        if data.startswith("confirm_") or data.startswith("reject_"):
            await self._handle_confirm_reject(chat_id, message, data, cb_id)
        elif data.startswith("reschedule_"):
             await self._handle_reschedule_init(chat_id, message, data, cb_id)
        elif data.startswith("rh_"): # Reschedule Hour
             await self._handle_reschedule_hour_select(chat_id, message, data, cb_id)
        elif data.startswith("rm_"): # Reschedule Minute
             await self._handle_reschedule_create_proposal(chat_id, message, data, cb_id)
        elif data.startswith("ra_"): # Reschedule Accept
             await self._handle_reschedule_accept(chat_id, message, data, cb_id)
        elif data.startswith("rd_"): # Reschedule Decline
             await self._handle_reschedule_decline(chat_id, message, data, cb_id)
        else:
             await bot_service.answer_callback_query(cb_id)

    async def _handle_confirm_reject(self, chat_id: str, message: dict, data: str, cb_id: str):
        action, booking_id = data.split("_", 1)

        stmt = select(Booking).options(
            selectinload(Booking.service),
            selectinload(Booking.master),
            selectinload(Booking.business)
        ).where(Booking.id == booking_id)
        result = await self.db.execute(stmt)
        booking = result.scalars().first()

        if not booking:
            await bot_service.answer_callback_query(cb_id, "Запись не найдена")
            return

        new_status = "confirmed" if action == "confirm" else "cancelled"

        # Update DB
        booking.status = new_status
        self.db.add(booking)
        await self.db.commit()

        status_text = "ПОДТВЕРЖДЕНА" if new_status == "confirmed" else "ОТКЛОНЕНА"
        icon = "✅" if new_status == "confirmed" else "❌"

        updated_text = f"{icon} Запись *{status_text}*\n\n" + message.get("text", "").split("\n", 1)[1] # Keep details

        await bot_service.edit_message(chat_id, message["message_id"], updated_text)
        await bot_service.answer_callback_query(cb_id, f"Запись {status_text.lower()}")

        # Notify client about status change
        from app.services.notification import notification_service
        await notification_service.notify_client_booking_status(self.db, booking)

    # ================= RESCHEDULE LOGIC =================

    async def _handle_reschedule_init(self, chat_id: str, message: dict, data: str, cb_id: str):
        booking_id = data.split("_")[1]
        
        # 1. Fetch booking
        stmt = select(Booking).where(Booking.id == booking_id)
        result = await self.db.execute(stmt)
        booking = result.scalars().first()
        if not booking:
            await bot_service.answer_callback_query(cb_id, "Запись не найдена")
            return
            
        await bot_service.answer_callback_query(cb_id, "Загружаю свободное время...")
        
        # Logic: 
        # For simplicity MVP, we just offer next 9:00 - 20:00 hours for the SAME DAY.
        # In real app, we check availability using correct service logic.
        
        # Generate hours 9..20
        hours = range(9, 21)
        
        # Build 4x3 keyboard
        keyboard = []
        row = []
        for h in hours:
            row.append({"text": f"{h}:00", "callback_data": f"rh_{booking_id}_{h}"})
            if len(row) == 4:
                keyboard.append(row)
                row = []
        if row:
            keyboard.append(row)
            
        text = f"🕐 *Выберите час для переноса*\n(Дата: {booking.start_at.strftime('%d.%m.%Y')})"
        await bot_service.edit_message(chat_id, message["message_id"], text, keyboard)

    async def _handle_reschedule_hour_select(self, chat_id: str, message: dict, data: str, cb_id: str):
        # rh_{booking_id}_{hour}
        parts = data.split("_")
        booking_id = parts[1]
        hour = int(parts[2])
        
        await bot_service.answer_callback_query(cb_id, "Выбираем минуты...")
        
        # Show minutes: 00, 15, 30, 45
        minutes = [0, 15, 30, 45]
        keyboard = [
            [{"text": f"{hour}:{m:02d}", "callback_data": f"rm_{booking_id}_{hour}_{m}"} for m in minutes],
            [{"text": "⬅️ Назад", "callback_data": f"reschedule_{booking_id}"}]
        ]
        
        text = f"🕐 *Выберите время*\nЧас: {hour}:00"
        await bot_service.edit_message(chat_id, message["message_id"], text, keyboard)

    async def _handle_reschedule_create_proposal(self, chat_id: str, message: dict, data: str, cb_id: str):
        # rm_{booking_id}_{hour}_{minute}
        parts = data.split("_")
        booking_id = parts[1]
        hour = int(parts[2])
        minute = int(parts[3])
        
        stmt = select(Booking).options(selectinload(Booking.business), selectinload(Booking.service)).where(Booking.id == booking_id)
        res = await self.db.execute(stmt)
        booking = res.scalars().first()
        
        if not booking:
             await bot_service.answer_callback_query(cb_id, "Ошибка booking")
             return

        proposed_time = f"{hour:02d}:{minute:02d}"
        # We need proposed_date datetime. Assuming SAME DAY for MVP simplicity as requested.
        # Or better, construct datetime.
        original_date = booking.start_at.date()
        proposed_dt = datetime.combine(original_date, datetime.strptime(proposed_time, "%H:%M").time())
        
        # Create Proposal
        proposal = RescheduleProposal(
            booking_id=booking.id,
            old_date=booking.start_at,
            old_time=booking.start_at.strftime("%H:%M"),
            proposed_date=proposed_dt,
            proposed_time=proposed_time,
            proposed_by="PROVIDER_BOT",
            status=RescheduleStatus.PENDING,
            expires_at=datetime.utcnow() + timedelta(hours=24)  # 24h to respond
        )
        self.db.add(proposal)
        await self.db.commit()
        await self.db.refresh(proposal)
        
        # Notify Client
        from app.services.notification import notification_service
        # Trick: attach booking to proposal OR reload
        proposal.booking = booking
        await notification_service.notify_client_reschedule_proposal(self.db, proposal)
        
        # Update Prov Msg
        await bot_service.edit_message(chat_id, message["message_id"], f"✅ Предложение отправлено клиенту:\n{proposed_time}")

    async def _handle_reschedule_accept(self, chat_id: str, message: dict, data: str, cb_id: str):
        # ra_{proposal_id}
        proposal_id = data.split("_")[1]
        
        stmt = select(RescheduleProposal).options(
            selectinload(RescheduleProposal.booking).options(selectinload(Booking.business), selectinload(Booking.client))
        ).where(RescheduleProposal.id == proposal_id)
        res = await self.db.execute(stmt)
        proposal = res.scalars().first()
        
        if not proposal or proposal.status != RescheduleStatus.PENDING:
             await bot_service.answer_callback_query(cb_id, "Предложение неактуально")
             return
             
        # Update Proposal
        proposal.status = RescheduleStatus.ACCEPTED
        
        # Update Booking
        booking = proposal.booking
        # Calculate new end
        duration = (booking.end_at - booking.start_at).total_seconds() / 60
        new_start = proposal.proposed_date
        
        booking.start_at = new_start
        booking.end_at = new_start + timedelta(minutes=duration)
        
        booking.status = "confirmed"
        
        self.db.add(booking)
        self.db.add(proposal)
        await self.db.commit()
        
        await bot_service.edit_message(chat_id, message["message_id"], "✅ Вы подтвердили перенос!")
        
        # Notify Provider
        from app.services.notification import notification_service
        await notification_service.notify_provider_reschedule_result(self.db, proposal, True)

    async def _handle_reschedule_decline(self, chat_id: str, message: dict, data: str, cb_id: str):
        # rd_{proposal_id}
        proposal_id = data.split("_")[1]
        stmt = select(RescheduleProposal).options(selectinload(RescheduleProposal.booking)).where(RescheduleProposal.id == proposal_id)
        res = await self.db.execute(stmt)
        proposal = res.scalars().first()
        
        if not proposal: return

        proposal.status = RescheduleStatus.DECLINED
        self.db.add(proposal)
        await self.db.commit()
        
        await bot_service.edit_message(chat_id, message["message_id"], "❌ Вы отклонили перенос.")
        
        # Notify Provider
        from app.services.notification import notification_service
        await notification_service.notify_provider_reschedule_result(self.db, proposal, False)
