// Unified Telegram Bot for @citakz_bot
// Single bot handling both clients and providers
// Deep links:
//   - t.me/citakz_bot?start=client_<bookingId> - Client subscription by phone
//   - t.me/citakz_bot?start=provider_<businessId> - Provider subscription
//   Legacy (backwards compat): c_<bookingId>, p_<businessId>, booking_<id>

import prisma from './lib/prisma';
import {
    linkClientSubscription,
    linkProviderSubscription,
    deactivateSubscriptions,
    getSubscriptionStatus,
    resolveClientChatIds,
} from './services/subscription.service';
import {
    editTelegramMessage as editTgMessage,
    editTelegramMessageWithKeyboard,
    answerCallbackQuery as answerCb,
} from './services/telegram.service';
import { initNotificationListeners } from './services/notification.service';
import eventBus from './services/event-bus';
import { formatPhoneDisplay, normalizePhone } from './utils/phone';

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '7634912115:AAHXvWmWqBwSK6yCoamybxkUrNLnAfpbVh4';
const TELEGRAM_API_URL = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`;

interface TelegramUpdate {
    update_id: number;
    message?: {
        message_id: number;
        from: { id: number; first_name: string };
        chat: { id: number; type: string };
        text?: string;
    };
    callback_query?: {
        id: string;
        from: { id: number; first_name: string };
        message?: {
            message_id: number;
            chat: { id: number };
            text?: string;
        };
        data?: string;
    };
}

interface GetUpdatesResponse {
    ok: boolean;
    result: TelegramUpdate[];
}

interface InlineKeyboardButton {
    text: string;
    callback_data?: string;
    url?: string;
}

let lastUpdateId = 0;

async function sendMessage(chatId: number, text: string, inlineKeyboard?: InlineKeyboardButton[][]): Promise<void> {
    try {
        const body: Record<string, unknown> = {
            chat_id: chatId,
            text,
            parse_mode: 'Markdown',
        };
        if (inlineKeyboard) {
            body.reply_markup = { inline_keyboard: inlineKeyboard };
        }
        await fetch(`${TELEGRAM_API_URL}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
    } catch (error) {
        console.error('Error sending message:', error);
    }
}

async function editMessage(chatId: number, messageId: number, text: string): Promise<void> {
    await editTgMessage(String(chatId), messageId, text);
}

async function answerCallbackQuery(callbackQueryId: string, text?: string): Promise<void> {
    await answerCb(callbackQueryId, text);
}

function formatDate(date: Date): string {
    const d = new Date(date);
    const day = d.getDate().toString().padStart(2, '0');
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const year = d.getFullYear();
    return `${day}.${month}.${year}`;
}

// ==================== DEEP LINK HANDLERS ====================

async function handleClientDeepLink(chatId: number, bookingId: string): Promise<void> {
    try {
        const result = await linkClientSubscription(String(chatId), bookingId);

        if (!result) {
            await sendMessage(chatId, `Запись не найдена.

Возможно, она была удалена или ссылка устарела.`);
            return;
        }

        await sendMessage(chatId, `*Вы подписались на уведомления!*

🏢 *Поставщик:* ${result.bookingDetails.businessName}
🖐️ *Услуга:* ${result.bookingDetails.serviceName}
👤 *Мастер:* ${result.bookingDetails.masterName}
📅 *Дата:* ${formatDate(result.bookingDetails.date)}
⏰ *Время:* ${result.bookingDetails.time}

*Номер:* ${formatPhoneDisplay(result.phone)}

Теперь все уведомления о записях с этим номером будут приходить сюда.

Чтобы отписаться: /unsubscribe`);

        console.log(`[Bot] Client subscribed: chatId=${chatId}, phone=${result.phone}`);
    } catch (error) {
        console.error('Error handling client deep link:', error);
        await sendMessage(chatId, 'Ошибка подписки. Попробуйте позже.');
    }
}

async function handleProviderDeepLink(chatId: number, businessId: string): Promise<void> {
    try {
        const result = await linkProviderSubscription(String(chatId), businessId);

        if (!result) {
            await sendMessage(chatId, `Бизнес не найден.

Возможно, он был удалён или ссылка устарела.`);
            return;
        }

        await sendMessage(chatId, `*Уведомления подключены!*

*Бизнес:* ${result.businessName}

Теперь вы будете получать:
- Уведомления о новых записях
- Кнопки подтверждения/отклонения

Для управления: [cita.kz](https://cita.kz/my/${result.slug})`, [
            [{ text: 'Открыть панель управления', url: `https://cita.kz/my/${result.slug}` }],
        ]);

        console.log(`[Bot] Provider subscribed: chatId=${chatId}, businessId=${businessId}`);
    } catch (error) {
        console.error('Error handling provider deep link:', error);
        await sendMessage(chatId, 'Ошибка подключения. Попробуйте позже.');
    }
}

/**
 * Handle phone-based subscription when bookingId is not available yet.
 * This is used when Telegram is opened before the booking is created.
 */
async function handlePhoneSubscription(chatId: number, phone: string): Promise<void> {
    try {
        const normalizedPhone = normalizePhone(phone);

        if (normalizedPhone.length !== 11) {
            await sendMessage(chatId, `Неверный формат номера телефона.

Попробуйте создать запись заново на cita.kz`);
            return;
        }

        // Upsert subscription directly for the phone
        await prisma.subscription.upsert({
            where: {
                telegramChatId_contextType_contextRef_channel: {
                    telegramChatId: String(chatId),
                    contextType: 'CLIENT_PHONE',
                    contextRef: normalizedPhone,
                    channel: 'TELEGRAM',
                },
            },
            update: { isActive: true },
            create: {
                telegramChatId: String(chatId),
                contextType: 'CLIENT_PHONE',
                contextRef: normalizedPhone,
                channel: 'TELEGRAM',
                isActive: true,
            },
        });

        await sendMessage(chatId, `*Вы подписались на уведомления!*

*Номер:* ${formatPhoneDisplay(normalizedPhone)}

Все уведомления о записях с этим номером будут приходить сюда.

Чтобы отписаться: /unsubscribe`);

        console.log(`[Bot] Phone subscription: chatId=${chatId}, phone=${normalizedPhone}`);
    } catch (error) {
        console.error('Error handling phone subscription:', error);
        await sendMessage(chatId, 'Ошибка подписки. Попробуйте позже.');
    }
}

// ==================== CALLBACK HANDLERS ====================

// Prefix-based callback router
async function handleCallbackQuery(callbackQuery: TelegramUpdate['callback_query']): Promise<void> {
    if (!callbackQuery?.data || !callbackQuery.message) return;

    const data = callbackQuery.data;

    // Route based on prefix
    if (data.startsWith('confirm_') || data.startsWith('reject_')) {
        return handleBookingConfirmReject(callbackQuery);
    }
    if (data.startsWith('reschedule_')) {
        return handleRescheduleInit(callbackQuery);
    }
    if (data.startsWith('rh_')) {
        return handleRescheduleHourSelect(callbackQuery);
    }
    if (data.startsWith('rm_')) {
        return handleRescheduleMinuteSelect(callbackQuery);
    }
    if (data.startsWith('ra_')) {
        return handleRescheduleAccept(callbackQuery);
    }
    if (data.startsWith('rd_')) {
        return handleRescheduleDecline(callbackQuery);
    }

    // Silently acknowledge unknown callbacks — never show error to user
    console.warn(`[Bot] Unknown callback_data: "${data}" from chat ${callbackQuery.message.chat.id}`);
    await answerCallbackQuery(callbackQuery.id);
}

// Confirm/reject booking (existing logic, extracted)
async function handleBookingConfirmReject(callbackQuery: NonNullable<TelegramUpdate['callback_query']>): Promise<void> {
    const chatId = callbackQuery.message!.chat.id;
    const data = callbackQuery.data!;

    const underscoreIdx = data.indexOf('_');
    const action = data.substring(0, underscoreIdx);
    const bookingId = data.substring(underscoreIdx + 1);

    try {
        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: { business: true, service: true, master: true },
        });

        if (!booking) {
            await answerCallbackQuery(callbackQuery.id, 'Запись не найдена');
            return;
        }

        if (booking.business.telegramChatId !== String(chatId)) {
            await answerCallbackQuery(callbackQuery.id, 'Нет доступа');
            return;
        }

        if (booking.status !== 'pending') {
            await answerCallbackQuery(callbackQuery.id, 'Запись уже обработана');
            return;
        }

        const oldStatus = booking.status;
        const newStatus = action === 'confirm' ? 'confirmed' : 'cancelled';

        await prisma.booking.update({
            where: { id: bookingId },
            data: { status: newStatus },
        });

        const statusEmoji = action === 'confirm' ? '\u2705' : '\u274c';
        const statusText = action === 'confirm' ? 'ПОДТВЕРЖДЕНА' : 'ОТКЛОНЕНА';

        const updatedText = `${statusEmoji} *Запись ${statusText}*

*Клиент:* ${booking.firstName}
*Телефон:* ${booking.phone}
*Услуга:* ${booking.service.name}
*Мастер:* ${booking.master.name}
*Дата:* ${formatDate(booking.date)}
*Время:* ${booking.time}`;

        await editMessage(chatId, callbackQuery.message!.message_id, updatedText);
        await answerCallbackQuery(callbackQuery.id, `Запись ${statusText.toLowerCase()}`);

        eventBus.emitBookingStatusChanged({
            booking: {
                id: booking.id,
                firstName: booking.firstName,
                phone: booking.phone,
                date: booking.date,
                time: booking.time,
                status: newStatus,
                notes: booking.notes || undefined,
            },
            business: {
                id: booking.business.id,
                name: booking.business.name,
                slug: booking.business.slug,
                address: booking.business.address,
                description: booking.business.description || undefined,
                telegramChatId: booking.business.telegramChatId,
            },
            service: {
                name: booking.service.name,
                price: booking.service.price,
                duration: booking.service.duration,
            },
            master: { name: booking.master.name },
            oldStatus,
            newStatus,
        });

        console.log(`[Bot] Booking ${bookingId} ${newStatus} by chat ${chatId}`);
    } catch (error) {
        console.error('Error handling confirm/reject callback:', error);
        await answerCallbackQuery(callbackQuery.id, 'Ошибка обработки');
    }
}

// ==================== RESCHEDULE HANDLERS ====================

// Step 1: Provider clicks "Другое время" → show hour selection (filtered by availability)
async function handleRescheduleInit(callbackQuery: NonNullable<TelegramUpdate['callback_query']>): Promise<void> {
    const chatId = callbackQuery.message!.chat.id;
    const bookingId = callbackQuery.data!.substring('reschedule_'.length);

    // Immediate answer to stop spinner
    await answerCallbackQuery(callbackQuery.id, '⏳ Загружаю свободное время...');

    try {
        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: { business: true, service: true, master: true },
        });

        if (!booking) {
            await sendMessage(chatId, '❌ Запись не найдена');
            return;
        }

        if (booking.business.telegramChatId !== String(chatId)) {
            await sendMessage(chatId, '⛔️ Нет доступа');
            await answerCallbackQuery(callbackQuery.id, 'Нет доступа');
            return;
        }

        if (!['pending', 'confirmed'].includes(booking.status)) {
            await sendMessage(chatId, '⛔️ Нельзя перенести эту запись');
            return;
        }

        // Check no pending proposal exists
        const existingPending = await prisma.rescheduleProposal.findFirst({
            where: { appointmentId: bookingId, status: 'PENDING' },
        });

        if (existingPending) {
            await sendMessage(chatId, '⚠️ Предложение уже отправлено');
            return;
        }

        // Get provider's working hours for the booking's day
        const bookingDate = new Date(booking.date);
        const dayOfWeek = bookingDate.getDay(); // 0=Sun, 1=Mon, ...

        // Try master-specific schedule first, fall back to business default
        let schedule = await prisma.schedule.findFirst({
            where: {
                businessId: booking.business.id,
                dayOfWeek,
                masterId: booking.masterId,
                isActive: true,
            },
        });

        if (!schedule) {
            schedule = await prisma.schedule.findFirst({
                where: {
                    businessId: booking.business.id,
                    dayOfWeek,
                    masterId: null,
                    isActive: true,
                },
            });
        }

        let startHour = 9;
        let endHour = 21;

        if (schedule) {
            startHour = parseInt(schedule.startTime.split(':')[0], 10);
            endHour = parseInt(schedule.endTime.split(':')[0], 10);
        }

        const serviceDuration = booking.service.duration;
        const startOfDay = new Date(bookingDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(bookingDate);
        endOfDay.setHours(23, 59, 59, 999);

        // Get all existing bookings for this master on this day (excluding the current booking)
        const existingBookings = await prisma.booking.findMany({
            where: {
                masterId: booking.masterId,
                date: { gte: startOfDay, lte: endOfDay },
                status: { not: 'cancelled' },
                id: { not: booking.id }, // Exclude current booking
            },
            include: { service: true },
        });

        // Helper: time string to minutes
        const timeToMinutes = (time: string): number => {
            const [h, m] = time.split(':').map(Number);
            return h * 60 + m;
        };

        // Helper: check if a time slot conflicts with existing bookings
        const hasConflict = (slotMinutes: number): boolean => {
            const slotEnd = slotMinutes + serviceDuration;
            return existingBookings.some(b => {
                const bStart = timeToMinutes(b.time);
                const bEnd = bStart + b.service.duration;
                return slotMinutes < bEnd && slotEnd > bStart;
            });
        };

        // Helper: check if time fits within working hours
        const fitsInSchedule = (slotMinutes: number): boolean => {
            const endTime = slotMinutes + serviceDuration;
            return slotMinutes >= startHour * 60 && endTime <= endHour * 60;
        };

        // Build hour selection keyboard (filtered: only hours with at least one valid minute)
        const validMinutes = [0, 15, 30, 45];
        const availableHours: number[] = [];

        for (let h = startHour; h < endHour; h++) {
            const hasValidMinute = validMinutes.some(m => {
                const slotMinutes = h * 60 + m;
                return fitsInSchedule(slotMinutes) && !hasConflict(slotMinutes);
            });
            if (hasValidMinute) {
                availableHours.push(h);
            }
        }

        if (availableHours.length === 0) {
            await sendMessage(chatId, '⚠️ Нет доступного времени для переноса');
            return;
        }

        // Build keyboard in 3 columns
        const hours: InlineKeyboardButton[][] = [];
        for (let i = 0; i < availableHours.length; i += 3) {
            const row: InlineKeyboardButton[] = [];
            for (let j = 0; j < 3 && i + j < availableHours.length; j++) {
                const hour = availableHours[i + j];
                row.push({
                    text: `${hour}`,
                    callback_data: `rh_${bookingId}_${hour}`,
                });
            }
            if (row.length > 0) hours.push(row);
        }

        const text = `🕐 *Выберите час*

*Клиент:* ${booking.firstName}
*Услуга:* ${booking.service.name}
*Текущее время:* ${formatDate(booking.date)}, ${booking.time}

Выберите новый час:`;

        await editTelegramMessageWithKeyboard(String(chatId), callbackQuery.message!.message_id, text, hours);

        console.log(`[Bot] Reschedule hour selection shown for booking ${bookingId}, ${availableHours.length} available hours`);
    } catch (error) {
        console.error('Error handling reschedule init:', error);
        await sendMessage(chatId, '❌ Ошибка обработки');
    }
}


// Step 2: Provider selects hour → show minute selection (filtered by availability)
async function handleRescheduleHourSelect(callbackQuery: NonNullable<TelegramUpdate['callback_query']>): Promise<void> {
    const chatId = callbackQuery.message!.chat.id;
    const data = callbackQuery.data!;

    // Parse: rh_<bookingId>_<hour>
    const parts = data.split('_');
    if (parts.length < 3) {
        // Can't answer gracefully if we haven't answered yet? 
        // We can just answer and return. Or send message.
        await answerCallbackQuery(callbackQuery.id, '❌ Ошибка данных');
        return;
    }
    const hourStr = parts[parts.length - 1];
    const bookingId = parts.slice(1, parts.length - 1).join('_');
    const hour = parseInt(hourStr, 10);

    // Immediate answer
    await answerCallbackQuery(callbackQuery.id, '⏳ Проверяю минуты...');

    if (isNaN(hour) || hour < 0 || hour > 23) {
        await sendMessage(chatId, '❌ Некорректный час');
        return;
    }

    try {
        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: { business: true, service: true, master: true },
        });

        if (!booking) {
            await sendMessage(chatId, '❌ Запись не найдена');
            return;
        }

        if (booking.business.telegramChatId !== String(chatId)) {
            await sendMessage(chatId, '⛔️ Нет доступа');
            return;
        }

        if (!['pending', 'confirmed'].includes(booking.status)) {
            await sendMessage(chatId, '⛔️ Нельзя перенести эту запись');
            return;
        }

        // Get schedule for end-of-day check
        const bookingDate = new Date(booking.date);
        const dayOfWeek = bookingDate.getDay();

        let schedule = await prisma.schedule.findFirst({
            where: {
                businessId: booking.business.id,
                dayOfWeek,
                masterId: booking.masterId,
                isActive: true,
            },
        });

        if (!schedule) {
            schedule = await prisma.schedule.findFirst({
                where: {
                    businessId: booking.business.id,
                    dayOfWeek,
                    masterId: null,
                    isActive: true,
                },
            });
        }

        let endHour = 21;
        if (schedule) {
            endHour = parseInt(schedule.endTime.split(':')[0], 10);
        }

        const serviceDuration = booking.service.duration;
        const startOfDay = new Date(bookingDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(bookingDate);
        endOfDay.setHours(23, 59, 59, 999);

        // Get existing bookings for this master (excluding current booking)
        const existingBookings = await prisma.booking.findMany({
            where: {
                masterId: booking.masterId,
                date: { gte: startOfDay, lte: endOfDay },
                status: { not: 'cancelled' },
                id: { not: booking.id },
            },
            include: { service: true },
        });

        // Helper functions
        const timeToMinutes = (time: string): number => {
            const [h, m] = time.split(':').map(Number);
            return h * 60 + m;
        };

        const hasConflict = (slotMinutes: number): boolean => {
            const slotEnd = slotMinutes + serviceDuration;
            return existingBookings.some(b => {
                const bStart = timeToMinutes(b.time);
                const bEnd = bStart + b.service.duration;
                return slotMinutes < bEnd && slotEnd > bStart;
            });
        };

        const fitsInSchedule = (slotMinutes: number): boolean => {
            const endTime = slotMinutes + serviceDuration;
            return endTime <= endHour * 60;
        };

        // Find available minutes for this hour
        const validMinutes = [0, 15, 30, 45];
        const availableMinutes: number[] = [];

        for (const m of validMinutes) {
            const slotMinutes = hour * 60 + m;
            if (fitsInSchedule(slotMinutes) && !hasConflict(slotMinutes)) {
                availableMinutes.push(m);
            }
        }

        if (availableMinutes.length === 0) {
            await sendMessage(chatId, '⚠️ Нет доступных минут в этом часе');
            return;
        }

        // Build minute selection keyboard (single row)
        const minuteButtons: InlineKeyboardButton[] = availableMinutes.map(m => ({
            text: `${hour}:${m.toString().padStart(2, '0')}`,
            callback_data: `rm_${bookingId}_${hour}_${m}`,
        }));

        // Add back button
        const keyboard: InlineKeyboardButton[][] = [
            minuteButtons,
            [{ text: '⬅️ Назад', callback_data: `reschedule_${bookingId}` }],
        ];

        const text = `🕐 *Выберите время*

*Клиент:* ${booking.firstName}
*Услуга:* ${booking.service.name}
*Текущее время:* ${formatDate(booking.date)}, ${booking.time}

Выберите минуты для ${hour}:00:`;

        await editTelegramMessageWithKeyboard(String(chatId), callbackQuery.message!.message_id, text, keyboard);

        console.log(`[Bot] Minute selection shown for booking ${bookingId}, hour ${hour}, ${availableMinutes.length} options`);
    } catch (error) {
        console.error('Error handling hour select:', error);
        await sendMessage(chatId, '❌ Ошибка обработки');
    }
}

// Step 3: Provider selects minute → create proposal
async function handleRescheduleMinuteSelect(callbackQuery: NonNullable<TelegramUpdate['callback_query']>): Promise<void> {
    const chatId = callbackQuery.message!.chat.id;
    const data = callbackQuery.data!;

    // Parse: rm_<bookingId>_<hour>_<minute>
    const parts = data.split('_');
    if (parts.length < 4) {
        await answerCallbackQuery(callbackQuery.id, '❌ Ошибка данных');
        return;
    }
    const minuteStr = parts[parts.length - 1];
    const hourStr = parts[parts.length - 2];
    const bookingId = parts.slice(1, parts.length - 2).join('_');
    const hour = parseInt(hourStr, 10);
    const minute = parseInt(minuteStr, 10);

    // Immediate answer
    await answerCallbackQuery(callbackQuery.id, '⏳ Обрабатываю...');

    if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
        await sendMessage(chatId, '❌ Некорректное время');
        return;
    }

    const proposedTime = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;

    try {
        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: { business: true, service: true, master: true },
        });

        if (!booking) {
            await sendMessage(chatId, '❌ Запись не найдена');
            return;
        }

        if (booking.business.telegramChatId !== String(chatId)) {
            await sendMessage(chatId, '⛔️ Нет доступа');
            return;
        }

        if (!['pending', 'confirmed'].includes(booking.status)) {
            await sendMessage(chatId, '⛔️ Нельзя перенести эту запись');
            return;
        }

        // Atomic: check no pending + create proposal
        const proposal = await prisma.$transaction(async (tx) => {
            const existingPending = await tx.rescheduleProposal.findFirst({
                where: { appointmentId: bookingId, status: 'PENDING' },
            });

            if (existingPending) {
                throw new Error('PROPOSAL_EXISTS');
            }

            return tx.rescheduleProposal.create({
                data: {
                    appointmentId: bookingId,
                    oldDate: booking.date,
                    oldTime: booking.time,
                    proposedDate: booking.date,
                    proposedTime,
                    proposedBy: 'PROVIDER_BOT',
                    status: 'PENDING',
                    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
                },
            });
        });

        // Update message to show confirmation
        const confirmText = `🔄 *Предложение отправлено!*

*Клиент:* ${booking.firstName}
*Услуга:* ${booking.service.name}
*Мастер:* ${booking.master.name}
*Текущее время:* ${formatDate(booking.date)}, ${booking.time}
*Предложенное время:* ${formatDate(booking.date)}, ${proposedTime}

Ожидаем ответ клиента.`;

        await editMessage(chatId, callbackQuery.message!.message_id, confirmText);
        // await answerCallbackQuery(callbackQuery.id, 'Предложение отправлено'); // Moved to start

        // Emit event → notification service sends to client
        eventBus.emitRescheduleProposed({
            proposal: {
                id: proposal.id,
                oldDate: proposal.oldDate,
                oldTime: proposal.oldTime,
                proposedDate: proposal.proposedDate,
                proposedTime: proposal.proposedTime,
                proposedBy: 'PROVIDER_BOT',
                status: 'PENDING',
            },
            booking: {
                id: booking.id,
                firstName: booking.firstName,
                phone: booking.phone,
                date: booking.date,
                time: booking.time,
                status: booking.status,
            },
            business: {
                id: booking.business.id,
                name: booking.business.name,
                slug: booking.business.slug,
                address: booking.business.address,
                description: booking.business.description || undefined,
                telegramChatId: booking.business.telegramChatId,
            },
            service: {
                name: booking.service.name,
                price: booking.service.price,
                duration: booking.service.duration,
            },
            master: { name: booking.master.name },
        });

        console.log(`[Bot] Reschedule proposal ${proposal.id} created for booking ${bookingId}, time: ${proposedTime}`);
    } catch (error: any) {
        if (error.message === 'PROPOSAL_EXISTS') {
            await sendMessage(chatId, '⚠️ Предложение уже отправлено');
            return;
        }
        console.error('Error creating reschedule proposal:', error);
        await sendMessage(chatId, '❌ Ошибка обработки');
    }
}


// Client accepts reschedule proposal
async function handleRescheduleAccept(callbackQuery: NonNullable<TelegramUpdate['callback_query']>): Promise<void> {
    const chatId = callbackQuery.message!.chat.id;
    const proposalId = callbackQuery.data!.substring('ra_'.length);

    try {
        const proposal = await prisma.rescheduleProposal.findUnique({
            where: { id: proposalId },
            include: {
                appointment: {
                    include: { business: true, service: true, master: true },
                },
            },
        });

        if (!proposal || !proposal.appointment) {
            await answerCallbackQuery(callbackQuery.id, 'Предложение не найдено');
            return;
        }

        // Verify client identity: chatId must be in resolveClientChatIds for this booking's phone
        const clientChatIds = await resolveClientChatIds(proposal.appointment.phone);
        if (!clientChatIds.includes(String(chatId))) {
            await answerCallbackQuery(callbackQuery.id, 'Нет доступа');
            return;
        }

        // Idempotent: if already processed, just inform
        if (proposal.status !== 'PENDING') {
            const statusMsg = proposal.status === 'ACCEPTED' ? 'Уже подтверждено' :
                proposal.status === 'DECLINED' ? 'Уже отклонено' : 'Предложение истекло';
            await answerCallbackQuery(callbackQuery.id, statusMsg);
            return;
        }

        // Check expiration
        if (proposal.expiresAt < new Date()) {
            await prisma.rescheduleProposal.update({
                where: { id: proposalId },
                data: { status: 'EXPIRED' },
            });
            await answerCallbackQuery(callbackQuery.id, 'Предложение истекло');
            await editMessage(chatId, callbackQuery.message!.message_id,
                '\u23f0 *Предложение о переносе истекло*\n\nСвяжитесь с салоном для записи на другое время.');
            return;
        }

        // Accept: update proposal + booking in transaction
        await prisma.$transaction(async (tx) => {
            await tx.rescheduleProposal.update({
                where: { id: proposalId },
                data: { status: 'ACCEPTED' },
            });
            await tx.booking.update({
                where: { id: proposal.appointmentId },
                data: {
                    date: proposal.proposedDate,
                    time: proposal.proposedTime,
                    status: 'confirmed',
                },
            });
        });

        const booking = proposal.appointment;

        const addressPart = `\n📍 *Адрес:* ${booking.business.address}`;
        const detailsPart = booking.business.description ? `\n📝 *Детали:* ${booking.business.description}` : '';

        await editMessage(chatId, callbackQuery.message!.message_id,
            `✅ *Перенос подтверждён!*\n\n🖐️ *Услуга:* ${booking.service.name}\n🏢 *Поставщик:* ${booking.business.name}\n📅 *Новое время:* ${formatDate(proposal.proposedDate)}, ${proposal.proposedTime}${addressPart}${detailsPart}\n\nЖдем вас!`);
        await answerCallbackQuery(callbackQuery.id, 'Перенос подтверждён');

        // Emit event → notify provider
        eventBus.emitRescheduleResponded({
            proposal: {
                id: proposal.id,
                oldDate: proposal.oldDate,
                oldTime: proposal.oldTime,
                proposedDate: proposal.proposedDate,
                proposedTime: proposal.proposedTime,
                proposedBy: proposal.proposedBy as 'PROVIDER_WEB' | 'PROVIDER_BOT',
                status: 'ACCEPTED',
            },
            booking: {
                id: booking.id,
                firstName: booking.firstName,
                phone: booking.phone,
                date: booking.date,
                time: booking.time,
                status: booking.status,
            },
            business: {
                id: booking.business.id,
                name: booking.business.name,
                slug: booking.business.slug,
                address: booking.business.address,
                description: booking.business.description || undefined,
                telegramChatId: booking.business.telegramChatId,
            },
            service: {
                name: booking.service.name,
                price: booking.service.price,
                duration: booking.service.duration,
            },
            master: { name: booking.master.name },
            responseStatus: 'ACCEPTED',
        });

        console.log(`[Bot] Reschedule proposal ${proposalId} ACCEPTED by client chat ${chatId}`);
    } catch (error) {
        console.error('Error handling reschedule accept:', error);
        await answerCallbackQuery(callbackQuery.id, 'Ошибка обработки');
    }
}

// Client declines reschedule proposal
async function handleRescheduleDecline(callbackQuery: NonNullable<TelegramUpdate['callback_query']>): Promise<void> {
    const chatId = callbackQuery.message!.chat.id;
    const proposalId = callbackQuery.data!.substring('rd_'.length);

    try {
        const proposal = await prisma.rescheduleProposal.findUnique({
            where: { id: proposalId },
            include: {
                appointment: {
                    include: { business: true, service: true, master: true },
                },
            },
        });

        if (!proposal || !proposal.appointment) {
            await answerCallbackQuery(callbackQuery.id, 'Предложение не найдено');
            return;
        }

        // Verify client identity
        const clientChatIds = await resolveClientChatIds(proposal.appointment.phone);
        if (!clientChatIds.includes(String(chatId))) {
            await answerCallbackQuery(callbackQuery.id, 'Нет доступа');
            return;
        }

        // Idempotent
        if (proposal.status !== 'PENDING') {
            const statusMsg = proposal.status === 'ACCEPTED' ? 'Уже подтверждено' :
                proposal.status === 'DECLINED' ? 'Уже отклонено' : 'Предложение истекло';
            await answerCallbackQuery(callbackQuery.id, statusMsg);
            return;
        }

        // Check expiration
        if (proposal.expiresAt < new Date()) {
            await prisma.rescheduleProposal.update({
                where: { id: proposalId },
                data: { status: 'EXPIRED' },
            });
            await answerCallbackQuery(callbackQuery.id, 'Предложение истекло');
            await editMessage(chatId, callbackQuery.message!.message_id,
                '\u23f0 *Предложение о переносе истекло*');
            return;
        }

        // Decline
        await prisma.rescheduleProposal.update({
            where: { id: proposalId },
            data: { status: 'DECLINED' },
        });

        const booking = proposal.appointment;

        await editMessage(chatId, callbackQuery.message!.message_id,
            `❌ *Перенос отклонён*\n\n🏢 *Поставщик:* ${booking.business.name}\n🖐️ *Услуга:* ${booking.service.name}\n📅 *Ваше время:* ${formatDate(proposal.oldDate)}, ${proposal.oldTime}\n\nЗапись остаётся без изменений.`);
        await answerCallbackQuery(callbackQuery.id, 'Перенос отклонён');

        // Emit event → notify provider
        eventBus.emitRescheduleResponded({
            proposal: {
                id: proposal.id,
                oldDate: proposal.oldDate,
                oldTime: proposal.oldTime,
                proposedDate: proposal.proposedDate,
                proposedTime: proposal.proposedTime,
                proposedBy: proposal.proposedBy as 'PROVIDER_WEB' | 'PROVIDER_BOT',
                status: 'DECLINED',
            },
            booking: {
                id: booking.id,
                firstName: booking.firstName,
                phone: booking.phone,
                date: booking.date,
                time: booking.time,
                status: booking.status,
            },
            business: {
                id: booking.business.id,
                name: booking.business.name,
                slug: booking.business.slug,
                address: booking.business.address,
                telegramChatId: booking.business.telegramChatId,
            },
            service: {
                name: booking.service.name,
                price: booking.service.price,
                duration: booking.service.duration,
            },
            master: { name: booking.master.name },
            responseStatus: 'DECLINED',
        });

        console.log(`[Bot] Reschedule proposal ${proposalId} DECLINED by client chat ${chatId}`);
    } catch (error) {
        console.error('Error handling reschedule decline:', error);
        await answerCallbackQuery(callbackQuery.id, 'Ошибка обработки');
    }
}

// ==================== MESSAGE HANDLERS ====================

async function showWelcome(chatId: number): Promise<void> {
    await sendMessage(chatId, `*Добро пожаловать в Cita.kz!*

Единый бот для уведомлений о записях.

*Для клиентов:*
После записи на cita.kz нажмите "Подписаться в Telegram" — и все уведомления о ваших записях будут приходить сюда.

*Для владельцев бизнеса:*
Нажмите "Уведомления в Telegram" в панели управления — и вы будете получать заявки с кнопками подтверждения.

Сайт: [cita.kz](https://cita.kz/hey)`, [
        [{ text: 'Открыть cita.kz', url: 'https://cita.kz/hey' }],
    ]);
}

async function handleMessage(update: TelegramUpdate): Promise<void> {
    if (!update.message?.text) return;

    const chatId = update.message.chat.id;
    const text = update.message.text.trim();

    // /start command
    if (text.startsWith('/start')) {
        const parts = text.split(' ');

        if (parts.length > 1) {
            const payload = parts[1];

            // New format: client_<bookingId>
            if (payload.startsWith('client_')) {
                await handleClientDeepLink(chatId, payload.substring(7));
                return;
            }

            // New format: provider_<businessId>
            if (payload.startsWith('provider_')) {
                await handleProviderDeepLink(chatId, payload.substring(9));
                return;
            }

            // Legacy: c_<bookingId>
            if (payload.startsWith('c_')) {
                await handleClientDeepLink(chatId, payload.substring(2));
                return;
            }

            // Legacy: p_<businessId>
            if (payload.startsWith('p_')) {
                await handleProviderDeepLink(chatId, payload.substring(2));
                return;
            }

            // Legacy: booking_<bookingId>
            if (payload.startsWith('booking_')) {
                await handleClientDeepLink(chatId, payload.replace('booking_', ''));
                return;
            }

            // Phone-based subscription: subscribe_<phone>
            if (payload.startsWith('subscribe_')) {
                await handlePhoneSubscription(chatId, payload.substring(10));
                return;
            }
        }

        await showWelcome(chatId);
        return;
    }

    // /help command
    if (text === '/help') {
        await sendMessage(chatId, `*Справка Cita.kz Bot*

*Команды:*
/start - Начало работы
/unsubscribe - Отписаться от уведомлений
/status - Проверить статус подписки
/help - Показать эту справку

*Для клиентов:*
1. Создайте запись на cita.kz
2. Нажмите "Подписаться в Telegram"
3. Получайте уведомления о статусе!

*Для владельцев бизнеса:*
1. Откройте панель управления на cita.kz
2. Нажмите "Уведомления в Telegram" в меню
3. Получайте заявки с кнопками!

По вопросам: @anuar_nurgazyyev`);
        return;
    }

    // /unsubscribe command
    if (text === '/unsubscribe') {
        try {
            const count = await deactivateSubscriptions(String(chatId));

            if (count > 0) {
                await sendMessage(chatId, `Вы отписались от ${count} уведомлений.

Чтобы подписаться снова, используйте /start`);
            } else {
                await sendMessage(chatId, `У вас нет активных подписок.

Используйте /start для начала.`);
            }

            console.log(`[Bot] Unsubscribed: chatId=${chatId}, count=${count}`);
        } catch (error) {
            console.error('Error unsubscribing:', error);
            await sendMessage(chatId, 'Ошибка отписки. Попробуйте позже.');
        }
        return;
    }

    // /status command
    if (text === '/status') {
        try {
            const status = await getSubscriptionStatus(String(chatId));

            if (status.clientPhones.length === 0 && status.providerBusinesses.length === 0) {
                await sendMessage(chatId, `Вы не подписаны на уведомления.

Используйте /start чтобы начать.`);
                return;
            }

            let msg = '*Ваши подписки:*\n\n';

            if (status.clientPhones.length > 0) {
                msg += '*Клиент (уведомления о записях):*\n';
                for (const phone of status.clientPhones) {
                    msg += `- ${formatPhoneDisplay(phone)}\n`;
                }
                msg += '\n';
            }

            if (status.providerBusinesses.length > 0) {
                msg += '*Бизнес (уведомления о заявках):*\n';
                for (const name of status.providerBusinesses) {
                    msg += `- ${name}\n`;
                }
            }

            await sendMessage(chatId, msg);
        } catch (error) {
            console.error('Error checking status:', error);
            await sendMessage(chatId, 'Ошибка проверки статуса.');
        }
        return;
    }

    // Unknown message
    await sendMessage(chatId, `Используйте /start для начала работы или /help для справки.`);
}

async function handleUpdate(update: TelegramUpdate): Promise<void> {
    try {
        if (update.callback_query) {
            await handleCallbackQuery(update.callback_query);
            return;
        }
        if (update.message) {
            await handleMessage(update);
        }
    } catch (error) {
        console.error('[Bot] Unhandled error in handleUpdate:', error);
    }
}

async function pollUpdates(): Promise<void> {
    try {
        const response = await fetch(
            `${TELEGRAM_API_URL}/getUpdates?offset=${lastUpdateId + 1}&timeout=30`
        );
        const data = await response.json() as GetUpdatesResponse;

        if (data.ok && data.result.length > 0) {
            for (const update of data.result) {
                await handleUpdate(update);
                lastUpdateId = update.update_id;
            }
        }
    } catch (error) {
        console.error('Polling error:', error);
    }
}

async function main(): Promise<void> {
    console.log('========================================');
    console.log('  Cita.kz Unified Bot (@citakz_bot)');
    console.log('========================================');
    console.log('');
    console.log('Deep link formats:');
    console.log('  Client:   t.me/citakz_bot?start=client_<bookingId>');
    console.log('  Provider: t.me/citakz_bot?start=provider_<businessId>');
    console.log('');

    // Initialize notification listeners for the bot process
    initNotificationListeners();

    console.log('Callback handlers: confirm_, reject_, reschedule_, rh_, ra_, rd_');
    console.log('Listening for updates...');

    // Clear any pending updates
    try {
        await fetch(`${TELEGRAM_API_URL}/getUpdates?offset=-1`);
    } catch (e) {
        // Ignore
    }

    while (true) {
        await pollUpdates();
    }
}

main().catch(console.error);
