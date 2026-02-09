import logging
import re
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, or_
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
        text = message.get("text", "").strip()
        logger.info(f"[TG] Message from {chat_id}: {text}")

        if text.startswith("/start"):
            args = text.split(" ", 1)
            if len(args) > 1 and args[1].strip():
                payload = args[1].strip()
                logger.info(f"[TG] Deep link payload: {payload}")
                await self._handle_deep_link(chat_id, payload)
            else:
                logger.info(f"[TG] Plain /start from {chat_id}")
                await bot_service.send_message(
                    chat_id,
                    "👋 *Добро пожаловать в Cita.kz!*\n\n"
                    "Единый бот для уведомлений о записях.\n\n"
                    "*Для клиентов:*\n"
                    "После записи на cita.kz нажмите «Подписаться в Telegram» — и все уведомления будут приходить сюда.\n\n"
                    "*Для владельцев бизнеса:*\n"
                    "Нажмите «Уведомления в Telegram» в панели управления — и вы будете получать заявки с кнопками подтверждения.\n\n"
                    "Сайт: [cita.kz](https://cita.kz)"
                )

        elif text == "/help":
            await bot_service.send_message(
                chat_id,
                "*Справка Cita.kz Bot*\n\n"
                "*Команды:*\n"
                "/start - Начало работы\n"
                "/unsubscribe - Отписаться от уведомлений\n"
                "/status - Проверить статус подписки\n"
                "/help - Показать эту справку\n\n"
                "*Для клиентов:*\n"
                "1. Создайте запись на cita.kz\n"
                "2. Нажмите «Подписаться в Telegram»\n"
                "3. Получайте уведомления о статусе!\n\n"
                "*Для владельцев бизнеса:*\n"
                "1. Откройте панель управления на cita.kz\n"
                "2. Нажмите «Уведомления в Telegram»\n"
                "3. Получайте заявки с кнопками!"
            )

        elif text == "/unsubscribe":
            await self._handle_unsubscribe(chat_id)

        elif text == "/status":
            await self._handle_status(chat_id)

        else:
            # Unknown command
            logger.info(f"[TG] Unknown message from {chat_id}: {text}")
            await bot_service.send_message(
                chat_id,
                "Используйте /start для начала работы или /help для справки."
            )

    async def _handle_unsubscribe(self, chat_id: str):
        """Deactivate all subscriptions for this chat"""
        stmt = select(Subscription).where(
            Subscription.telegram_chat_id == chat_id,
            Subscription.is_active == True
        )
        result = await self.db.execute(stmt)
        subs = list(result.scalars().all())

        count = len(subs)
        for sub in subs:
            sub.is_active = False
            self.db.add(sub)

        await self.db.commit()

        if count > 0:
            await bot_service.send_message(
                chat_id,
                f"Вы отписались от {count} уведомлений.\n\n"
                "Чтобы подписаться снова, используйте /start"
            )
        else:
            await bot_service.send_message(
                chat_id,
                "У вас нет активных подписок.\n\n"
                "Используйте /start для начала."
            )
        logger.info(f"[TG] Unsubscribed: chatId={chat_id}, count={count}")

    async def _handle_status(self, chat_id: str):
        """Show subscription status"""
        stmt = select(Subscription).where(
            Subscription.telegram_chat_id == chat_id,
            Subscription.is_active == True
        )
        result = await self.db.execute(stmt)
        subs = list(result.scalars().all())

        if not subs:
            await bot_service.send_message(
                chat_id,
                "Вы не подписаны на уведомления.\n\n"
                "Используйте /start чтобы начать."
            )
            return

        client_phones = []
        provider_businesses = []

        for sub in subs:
            if sub.context_type == SubscriptionContextType.CLIENT_PHONE:
                client_phones.append(sub.context_ref)
            elif sub.context_type == SubscriptionContextType.PROVIDER_BUSINESS:
                # Get business name
                biz_stmt = select(Business).where(Business.id == sub.context_ref)
                biz_res = await self.db.execute(biz_stmt)
                biz = biz_res.scalars().first()
                if biz:
                    provider_businesses.append(biz.name)

        msg = "*Ваши подписки:*\n\n"

        if client_phones:
            msg += "*Клиент (уведомления о записях):*\n"
            for phone in client_phones:
                msg += f"- {phone}\n"
            msg += "\n"

        if provider_businesses:
            msg += "*Бизнес (уведомления о заявках):*\n"
            for name in provider_businesses:
                msg += f"- {name}\n"

        await bot_service.send_message(chat_id, msg)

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

    async def _link_provider_by_phone(self, chat_id: str, business_id: str):
        """Link provider by business ID (UUID)"""
        logger.info(f"[TG] _link_provider_by_phone: chat_id={chat_id}, business_id={business_id}")

        # Search by business ID
        stmt = select(Business).where(Business.id == business_id)
        result = await self.db.execute(stmt)
        business = result.scalars().first()

        if not business:
            logger.warning(f"[TG] Business not found for ID: {business_id}")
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

        # Send welcome message
        await bot_service.send_message(
            chat_id,
            f"✅ Уведомления для *{business.name}* подключены!\n\n"
            f"📱 Ваш кабинет: https://cita.kz/my/{business.slug}\n"
            f"🔗 Ссылка для клиентов: https://cita.kz/{business.slug}"
        )

        # Generate and send QR code with text
        try:
            from app.services.qr_service import generate_qr_code_with_text
            booking_url = f"https://cita.kz/{business.slug}"
            qr_image = generate_qr_code_with_text(booking_url, business.name, business.slug)
            await bot_service.send_photo(
                chat_id,
                qr_image,
                caption=f"📲 *QR-код для записи клиентов*\n\nПокажите этот код клиентам — они смогут отсканировать и записаться к вам!",
                filename=f"qr_{business.slug}.png"
            )
        except Exception as e:
            logger.error(f"[TG] Failed to send QR code: {e}", exc_info=True)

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
         logger.info(f"[TG] Creating subscriptions for booking {booking_id}, phone={phone}")

         # Create subscription for PHONE (for phone-based lookups)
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

         # ALSO create subscription for BOOKING_ID (for booking-based lookups)
         booking_sub_stmt = select(Subscription).where(
            Subscription.telegram_chat_id == chat_id,
            Subscription.context_type == SubscriptionContextType.CLIENT_BOOKING,
            Subscription.context_ref == booking_id
         )
         booking_sub_res = await self.db.execute(booking_sub_stmt)
         booking_sub = booking_sub_res.scalars().first()

         if not booking_sub:
             booking_sub = Subscription(
                telegram_chat_id=chat_id,
                context_type=SubscriptionContextType.CLIENT_BOOKING,
                context_ref=booking_id,
                channel=SubscriptionChannel.TELEGRAM,
                is_active=True
            )
             self.db.add(booking_sub)
             logger.info(f"[TG] Created CLIENT_BOOKING subscription for {booking_id}")
         else:
             booking_sub.is_active = True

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
         logger.info(f"[TG] _link_client_phone: chat_id={chat_id}, phone={phone}")

         # Create phone variants for searching (with and without +)
         phone_variants = [phone]
         if phone.startswith('+'):
             phone_variants.append(phone[1:])
         else:
             phone_variants.append('+' + phone)

         # Create CLIENT_PHONE subscription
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
             logger.info(f"[TG] Created CLIENT_PHONE subscription for {phone}")
         else:
             sub.is_active = True

         # ALSO find all active bookings for this phone and create CLIENT_BOOKING subscriptions
         from sqlalchemy import or_
         booking_stmt = select(Booking).where(
             or_(*[Booking.phone == p for p in phone_variants]),
             Booking.status.in_(["pending", "confirmed"])
         )
         booking_res = await self.db.execute(booking_stmt)
         bookings = booking_res.scalars().all()

         bookings_linked = 0
         for booking in bookings:
             # Check if CLIENT_BOOKING subscription already exists
             existing_stmt = select(Subscription).where(
                 Subscription.telegram_chat_id == chat_id,
                 Subscription.context_type == SubscriptionContextType.CLIENT_BOOKING,
                 Subscription.context_ref == booking.id
             )
             existing_res = await self.db.execute(existing_stmt)
             existing = existing_res.scalars().first()

             if not existing:
                 booking_sub = Subscription(
                     telegram_chat_id=chat_id,
                     context_type=SubscriptionContextType.CLIENT_BOOKING,
                     context_ref=booking.id,
                     channel=SubscriptionChannel.TELEGRAM,
                     is_active=True
                 )
                 self.db.add(booking_sub)
                 bookings_linked += 1
                 logger.info(f"[TG] Created CLIENT_BOOKING subscription for booking {booking.id}")

         await self.db.commit()
         logger.info(f"[TG] Phone subscription complete: {bookings_linked} bookings linked")

         await bot_service.send_message(
             chat_id,
             f"✅ *Спасибо, вы подписались на уведомления!*\n\n"
             f"Если поставщик что-то изменит в вашей записи, вы сразу об этом узнаете.\n\n"
             f"Чтобы отписаться: /unsubscribe"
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

        # Verify provider identity
        if booking.business.telegram_chat_id != chat_id:
            await bot_service.answer_callback_query(cb_id, "Нет доступа")
            return

        # Check if already processed
        if booking.status not in ["pending"]:
            await bot_service.answer_callback_query(cb_id, "Запись уже обработана")
            return

        new_status = "confirmed" if action == "confirm" else "cancelled"

        # Update DB
        booking.status = new_status
        self.db.add(booking)
        await self.db.commit()
        await self.db.refresh(booking)

        status_text = "ПОДТВЕРЖДЕНА" if new_status == "confirmed" else "ОТКЛОНЕНА"
        icon = "✅" if new_status == "confirmed" else "❌"

        # Build updated message with booking details
        master_name = booking.master.name if booking.master else "Не указан"
        updated_text = (
            f"{icon} *Запись {status_text}*\n\n"
            f"👤 *Клиент:* {booking.first_name}\n"
            f"📱 *Телефон:* {booking.phone}\n"
            f"💇 *Услуга:* {booking.service.name}\n"
            f"👨‍💼 *Мастер:* {master_name}\n"
            f"📅 *Дата:* {booking.start_at.strftime('%d.%m.%Y')}\n"
            f"⏰ *Время:* {booking.start_at.strftime('%H:%M')}"
        )

        await bot_service.edit_message(chat_id, message["message_id"], updated_text)
        await bot_service.answer_callback_query(cb_id, f"Запись {status_text.lower()}")

        logger.info(f"[TG] Booking {booking_id} {new_status} by chat {chat_id}")

        # Notify client about status change
        from app.services.notification import notification_service
        await notification_service.notify_client_booking_status(self.db, booking)

    # ================= RESCHEDULE LOGIC =================

    async def _handle_reschedule_init(self, chat_id: str, message: dict, data: str, cb_id: str):
        import asyncio
        booking_id = data.split("_")[1]

        # 1. Fetch booking with relations AND check for pending proposals in parallel
        booking_stmt = select(Booking).options(
            selectinload(Booking.service),
            selectinload(Booking.master),
            selectinload(Booking.business)
        ).where(Booking.id == booking_id)

        pending_stmt = select(RescheduleProposal).where(
            RescheduleProposal.booking_id == booking_id,
            RescheduleProposal.status == RescheduleStatus.PENDING
        )

        # Run both queries in parallel
        booking_result, pending_result = await asyncio.gather(
            self.db.execute(booking_stmt),
            self.db.execute(pending_stmt)
        )

        booking = booking_result.scalars().first()
        has_pending = pending_result.scalars().first() is not None

        if not booking:
            await bot_service.answer_callback_query(cb_id, "Запись не найдена")
            return

        if booking.business.telegram_chat_id != chat_id:
            await bot_service.answer_callback_query(cb_id, "Нет доступа")
            return

        if booking.status not in ["pending", "confirmed"]:
            await bot_service.answer_callback_query(cb_id, "Нельзя перенести эту запись")
            return

        if has_pending:
            await bot_service.answer_callback_query(cb_id, "Предложение уже отправлено")
            return

        await bot_service.answer_callback_query(cb_id, "⏳ Загружаю...")

        # 2. Get schedule and existing bookings in PARALLEL
        booking_date = booking.start_at.date()
        day_of_week = booking_date.weekday()

        from datetime import datetime as dt
        start_of_day = dt.combine(booking_date, dt.min.time())
        end_of_day = dt.combine(booking_date, dt.max.time())

        # Single query for schedules (both master-specific and business default)
        schedule_stmt = select(Schedule).where(
            Schedule.business_id == booking.business_id,
            Schedule.day_of_week == day_of_week,
            Schedule.is_active == True,
            or_(Schedule.master_id == booking.master_id, Schedule.master_id.is_(None))
        ).order_by(Schedule.master_id.desc().nullslast())  # Master-specific first

        bookings_stmt = select(Booking).options(selectinload(Booking.service)).where(
            Booking.master_id == booking.master_id,
            Booking.start_at >= start_of_day,
            Booking.start_at < end_of_day,
            Booking.status.notin_(["cancelled", "rejected"]),
            Booking.id != booking.id
        )

        # Run both in parallel
        sched_result, bookings_result = await asyncio.gather(
            self.db.execute(schedule_stmt),
            self.db.execute(bookings_stmt)
        )

        schedule = sched_result.scalars().first()  # Gets master-specific first due to ordering
        existing_bookings = list(bookings_result.scalars().all())

        start_hour = 9
        end_hour = 21
        if schedule:
            start_hour = int(schedule.start_time.split(':')[0])
            end_hour = int(schedule.end_time.split(':')[0])

        service_duration = booking.service.duration if booking.service else 30

        # Pre-compute busy minutes set for O(1) conflict check
        busy_minutes = set()
        for b in existing_bookings:
            b_start = b.start_at.hour * 60 + b.start_at.minute
            b_end = b.end_at.hour * 60 + b.end_at.minute
            for m in range(b_start, b_end):
                busy_minutes.add(m)

        schedule_start = start_hour * 60
        schedule_end = end_hour * 60

        def is_slot_available(slot_minutes: int) -> bool:
            # Check if slot fits in schedule
            if slot_minutes < schedule_start or (slot_minutes + service_duration) > schedule_end:
                return False
            # Check if any minute in the slot is busy
            for m in range(slot_minutes, slot_minutes + service_duration):
                if m in busy_minutes:
                    return False
            return True

        # Find available hours - check only 15-min slots (0, 15, 30, 45)
        valid_minutes = [0, 15, 30, 45]
        available_hours = [
            h for h in range(start_hour, end_hour)
            if any(is_slot_available(h * 60 + m) for m in valid_minutes)
        ]

        if not available_hours:
            text = "⚠️ Нет доступного времени для переноса на эту дату"
            await bot_service.edit_message(chat_id, message["message_id"], text)
            return

        # 5. Build keyboard
        keyboard = []
        row = []
        for h in available_hours:
            row.append({"text": f"{h}:00", "callback_data": f"rh_{booking_id}_{h}"})
            if len(row) == 3:
                keyboard.append(row)
                row = []
        if row:
            keyboard.append(row)

        master_name = booking.master.name if booking.master else "Мастер"
        text = (
            f"🕐 *Выберите час*\n\n"
            f"👤 *Клиент:* {booking.first_name}\n"
            f"💇 *Услуга:* {booking.service.name}\n"
            f"📅 *Текущее время:* {booking.start_at.strftime('%d.%m.%Y')} {booking.start_at.strftime('%H:%M')}\n\n"
            f"Выберите новый час:"
        )
        await bot_service.edit_message(chat_id, message["message_id"], text, keyboard)

    async def _handle_reschedule_hour_select(self, chat_id: str, message: dict, data: str, cb_id: str):
        import asyncio
        # rh_{booking_id}_{hour}
        parts = data.split("_")
        booking_id = parts[1]
        hour = int(parts[2])

        await bot_service.answer_callback_query(cb_id, "⏳")

        # Fetch booking first to get needed IDs
        booking_stmt = select(Booking).options(
            selectinload(Booking.service),
            selectinload(Booking.master),
            selectinload(Booking.business)
        ).where(Booking.id == booking_id)
        result = await self.db.execute(booking_stmt)
        booking = result.scalars().first()

        if not booking:
            return

        # Now run schedule and bookings queries in parallel
        booking_date = booking.start_at.date()
        day_of_week = booking_date.weekday()

        from datetime import datetime as dt
        start_of_day = dt.combine(booking_date, dt.min.time())
        end_of_day = dt.combine(booking_date, dt.max.time())

        schedule_stmt = select(Schedule).where(
            Schedule.business_id == booking.business_id,
            Schedule.day_of_week == day_of_week,
            Schedule.is_active == True,
            or_(Schedule.master_id == booking.master_id, Schedule.master_id.is_(None))
        ).order_by(Schedule.master_id.desc().nullslast())

        bookings_stmt = select(Booking).options(selectinload(Booking.service)).where(
            Booking.master_id == booking.master_id,
            Booking.start_at >= start_of_day,
            Booking.start_at < end_of_day,
            Booking.status.notin_(["cancelled", "rejected"]),
            Booking.id != booking.id
        )

        sched_result, bookings_result = await asyncio.gather(
            self.db.execute(schedule_stmt),
            self.db.execute(bookings_stmt)
        )

        schedule = sched_result.scalars().first()
        existing_bookings = list(bookings_result.scalars().all())

        end_hour = 21
        if schedule:
            end_hour = int(schedule.end_time.split(':')[0])

        service_duration = booking.service.duration if booking.service else 30
        schedule_end = end_hour * 60

        # Pre-compute busy minutes for O(1) lookup
        busy_minutes = set()
        for b in existing_bookings:
            b_start = b.start_at.hour * 60 + b.start_at.minute
            b_end = b.end_at.hour * 60 + b.end_at.minute
            for m in range(b_start, b_end):
                busy_minutes.add(m)

        def is_slot_available(slot_minutes: int) -> bool:
            if (slot_minutes + service_duration) > schedule_end:
                return False
            for m in range(slot_minutes, slot_minutes + service_duration):
                if m in busy_minutes:
                    return False
            return True

        # Find available minutes for this hour
        available_minutes = [
            m for m in [0, 15, 30, 45]
            if is_slot_available(hour * 60 + m)
        ]

        if not available_minutes:
            await bot_service.edit_message(
                chat_id, message["message_id"],
                "⚠️ Нет доступных минут в этом часе"
            )
            return

        keyboard = [
            [{"text": f"{hour}:{m:02d}", "callback_data": f"rm_{booking_id}_{hour}_{m}"} for m in available_minutes],
            [{"text": "⬅️ Назад", "callback_data": f"reschedule_{booking_id}"}]
        ]

        text = (
            f"🕐 *Выберите время*\n\n"
            f"👤 *Клиент:* {booking.first_name}\n"
            f"💇 *Услуга:* {booking.service.name}\n"
            f"📅 *Текущее время:* {booking.start_at.strftime('%d.%m.%Y')} {booking.start_at.strftime('%H:%M')}\n\n"
            f"Выберите минуты для {hour}:00:"
        )
        await bot_service.edit_message(chat_id, message["message_id"], text, keyboard)

    async def _handle_reschedule_create_proposal(self, chat_id: str, message: dict, data: str, cb_id: str):
        # rm_{booking_id}_{hour}_{minute}
        parts = data.split("_")
        booking_id = parts[1]
        hour = int(parts[2])
        minute = int(parts[3])

        await bot_service.answer_callback_query(cb_id, "⏳ Обрабатываю...")

        stmt = select(Booking).options(
            selectinload(Booking.business),
            selectinload(Booking.service),
            selectinload(Booking.master)
        ).where(Booking.id == booking_id)
        res = await self.db.execute(stmt)
        booking = res.scalars().first()

        if not booking:
            await bot_service.send_message(chat_id, "❌ Запись не найдена")
            return

        if booking.status not in ["pending", "confirmed"]:
            await bot_service.send_message(chat_id, "⛔️ Нельзя перенести эту запись")
            return

        proposed_time = f"{hour:02d}:{minute:02d}"
        # Strip timezone to match database TIMESTAMP WITHOUT TIME ZONE
        old_start = booking.start_at.replace(tzinfo=None) if booking.start_at.tzinfo else booking.start_at
        original_date = old_start.date()
        proposed_dt = datetime.combine(original_date, datetime.strptime(proposed_time, "%H:%M").time())

        # Create Proposal
        proposal = RescheduleProposal(
            booking_id=booking.id,
            old_date=old_start,
            old_time=old_start.strftime("%H:%M"),
            proposed_date=proposed_dt,
            proposed_time=proposed_time,
            proposed_by="PROVIDER_BOT",
            status=RescheduleStatus.PENDING,
            expires_at=datetime.utcnow() + timedelta(hours=24)
        )
        self.db.add(proposal)
        await self.db.commit()
        await self.db.refresh(proposal)

        # Notify Client
        from app.services.notification import notification_service
        proposal.booking = booking
        notification_sent = await notification_service.notify_client_reschedule_proposal(self.db, proposal)

        # Update Provider message
        master_name = booking.master.name if booking.master else "Мастер"

        if notification_sent:
            confirm_text = (
                f"🔄 *Предложение отправлено!*\n\n"
                f"👤 *Клиент:* {booking.first_name}\n"
                f"💇 *Услуга:* {booking.service.name}\n"
                f"👨‍💼 *Мастер:* {master_name}\n"
                f"📅 *Текущее время:* {booking.start_at.strftime('%d.%m.%Y')} {booking.start_at.strftime('%H:%M')}\n"
                f"✅ *Предложенное время:* {booking.start_at.strftime('%d.%m.%Y')} {proposed_time}\n\n"
                f"Ожидаем ответ клиента."
            )
        else:
            confirm_text = (
                f"⚠️ *Предложение создано, но клиент не получит уведомление*\n\n"
                f"👤 *Клиент:* {booking.first_name}\n"
                f"📱 *Телефон:* {booking.phone}\n"
                f"💇 *Услуга:* {booking.service.name}\n"
                f"✅ *Предложенное время:* {booking.start_at.strftime('%d.%m.%Y')} {proposed_time}\n\n"
                f"❗️ Клиент не подключил Telegram-уведомления.\n"
                f"Свяжитесь с клиентом по телефону."
            )
        await bot_service.edit_message(chat_id, message["message_id"], confirm_text)

        logger.info(f"[TG] Reschedule proposal {proposal.id} created for booking {booking_id}, time: {proposed_time}")

    async def _resolve_client_chat_ids(self, phone: str, booking_id: str = None) -> list:
        """Get all chat IDs subscribed to this phone number or booking"""
        chat_ids = set()

        # 1. Look for CLIENT_BOOKING subscriptions (most reliable)
        if booking_id:
            booking_stmt = select(Subscription.telegram_chat_id).where(
                Subscription.context_type == SubscriptionContextType.CLIENT_BOOKING,
                Subscription.context_ref == booking_id,
                Subscription.is_active == True
            )
            result = await self.db.execute(booking_stmt)
            chat_ids.update(row[0] for row in result.all())

        # 2. Also look for CLIENT_PHONE subscriptions
        phone_stmt = select(Subscription.telegram_chat_id).where(
            Subscription.context_type == SubscriptionContextType.CLIENT_PHONE,
            Subscription.context_ref == phone,
            Subscription.is_active == True
        )
        result = await self.db.execute(phone_stmt)
        chat_ids.update(row[0] for row in result.all())

        return list(chat_ids)

    async def _handle_reschedule_accept(self, chat_id: str, message: dict, data: str, cb_id: str):
        # ra_{proposal_id}
        proposal_id = data.split("_")[1]

        stmt = select(RescheduleProposal).options(
            selectinload(RescheduleProposal.booking).options(
                selectinload(Booking.business),
                selectinload(Booking.service),
                selectinload(Booking.master)
            )
        ).where(RescheduleProposal.id == proposal_id)
        res = await self.db.execute(stmt)
        proposal = res.scalars().first()

        if not proposal:
            await bot_service.answer_callback_query(cb_id, "Предложение не найдено")
            return

        # Verify client identity
        client_chat_ids = await self._resolve_client_chat_ids(proposal.booking.phone, proposal.booking.id)
        if chat_id not in client_chat_ids:
            await bot_service.answer_callback_query(cb_id, "Нет доступа")
            return

        if proposal.status != RescheduleStatus.PENDING:
            status_msg = {
                RescheduleStatus.ACCEPTED: "Уже подтверждено",
                RescheduleStatus.DECLINED: "Уже отклонено",
                RescheduleStatus.EXPIRED: "Предложение истекло"
            }.get(proposal.status, "Предложение неактуально")
            await bot_service.answer_callback_query(cb_id, status_msg)
            return

        # Check expiration
        if proposal.expires_at < datetime.utcnow():
            proposal.status = RescheduleStatus.EXPIRED
            self.db.add(proposal)
            await self.db.commit()
            await bot_service.answer_callback_query(cb_id, "Предложение истекло")
            await bot_service.edit_message(
                chat_id, message["message_id"],
                "⏰ *Предложение о переносе истекло*\n\nСвяжитесь с салоном для записи на другое время."
            )
            return

        # Update Proposal
        proposal.status = RescheduleStatus.ACCEPTED

        # Update Booking
        booking = proposal.booking
        duration = (booking.end_at - booking.start_at).total_seconds() / 60
        new_start = proposal.proposed_date

        booking.start_at = new_start
        booking.end_at = new_start + timedelta(minutes=duration)
        booking.status = "confirmed"

        self.db.add(booking)
        self.db.add(proposal)
        await self.db.commit()

        # Build confirmation message for client
        address = booking.business.address or "Адрес уточняйте у мастера"
        accept_text = (
            f"✅ *Перенос подтверждён!*\n\n"
            f"🏢 *Поставщик:* {booking.business.name}\n"
            f"💇 *Услуга:* {booking.service.name}\n"
            f"📅 *Новое время:* {proposal.proposed_date.strftime('%d.%m.%Y')} {proposal.proposed_time}\n"
            f"📍 *Адрес:* {address}\n\n"
            f"Ждем вас!"
        )
        await bot_service.edit_message(chat_id, message["message_id"], accept_text)
        await bot_service.answer_callback_query(cb_id, "Перенос подтверждён")

        logger.info(f"[TG] Reschedule proposal {proposal_id} ACCEPTED by client chat {chat_id}")

        # Notify Provider
        from app.services.notification import notification_service
        await notification_service.notify_provider_reschedule_result(self.db, proposal, True)

    async def _handle_reschedule_decline(self, chat_id: str, message: dict, data: str, cb_id: str):
        # rd_{proposal_id}
        proposal_id = data.split("_")[1]

        stmt = select(RescheduleProposal).options(
            selectinload(RescheduleProposal.booking).options(
                selectinload(Booking.business),
                selectinload(Booking.service)
            )
        ).where(RescheduleProposal.id == proposal_id)
        res = await self.db.execute(stmt)
        proposal = res.scalars().first()

        if not proposal:
            await bot_service.answer_callback_query(cb_id, "Предложение не найдено")
            return

        # Verify client identity
        client_chat_ids = await self._resolve_client_chat_ids(proposal.booking.phone, proposal.booking.id)
        if chat_id not in client_chat_ids:
            await bot_service.answer_callback_query(cb_id, "Нет доступа")
            return

        if proposal.status != RescheduleStatus.PENDING:
            status_msg = {
                RescheduleStatus.ACCEPTED: "Уже подтверждено",
                RescheduleStatus.DECLINED: "Уже отклонено",
                RescheduleStatus.EXPIRED: "Предложение истекло"
            }.get(proposal.status, "Предложение неактуально")
            await bot_service.answer_callback_query(cb_id, status_msg)
            return

        proposal.status = RescheduleStatus.DECLINED
        self.db.add(proposal)
        await self.db.commit()

        booking = proposal.booking
        decline_text = (
            f"❌ *Перенос отклонён*\n\n"
            f"🏢 *Поставщик:* {booking.business.name}\n"
            f"💇 *Услуга:* {booking.service.name}\n"
            f"📅 *Ваше время:* {proposal.old_date.strftime('%d.%m.%Y')} {proposal.old_time}\n\n"
            f"Запись остаётся без изменений."
        )
        await bot_service.edit_message(chat_id, message["message_id"], decline_text)
        await bot_service.answer_callback_query(cb_id, "Перенос отклонён")

        logger.info(f"[TG] Reschedule proposal {proposal_id} DECLINED by client chat {chat_id}")
        
        # Notify Provider
        from app.services.notification import notification_service
        await notification_service.notify_provider_reschedule_result(self.db, proposal, False)
