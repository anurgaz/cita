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
} from './services/subscription.service';
import {
    editTelegramMessage as editTgMessage,
    answerCallbackQuery as answerCb,
} from './services/telegram.service';
import { initNotificationListeners } from './services/notification.service';
import eventBus from './services/event-bus';
import { formatPhoneDisplay } from './utils/phone';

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

*Салон:* ${result.bookingDetails.businessName}
*Услуга:* ${result.bookingDetails.serviceName}
*Мастер:* ${result.bookingDetails.masterName}
*Дата:* ${formatDate(result.bookingDetails.date)}
*Время:* ${result.bookingDetails.time}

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

// ==================== CALLBACK HANDLERS ====================

async function handleCallbackQuery(callbackQuery: TelegramUpdate['callback_query']): Promise<void> {
    if (!callbackQuery?.data || !callbackQuery.message) return;

    const chatId = callbackQuery.message.chat.id;
    const data = callbackQuery.data;

    // Parse callback_data: confirm_bookingId or reject_bookingId
    const underscoreIdx = data.indexOf('_');
    if (underscoreIdx === -1) {
        await answerCallbackQuery(callbackQuery.id, 'Неизвестная команда');
        return;
    }

    const action = data.substring(0, underscoreIdx);
    const bookingId = data.substring(underscoreIdx + 1);

    if (!['confirm', 'reject'].includes(action) || !bookingId) {
        await answerCallbackQuery(callbackQuery.id, 'Неизвестная команда');
        return;
    }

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

        // Update the provider's message (remove buttons, show final status)
        const statusEmoji = action === 'confirm' ? '✅' : '❌';
        const statusText = action === 'confirm' ? 'ПОДТВЕРЖДЕНА' : 'ОТКЛОНЕНА';

        const updatedText = `${statusEmoji} *Запись ${statusText}*

*Клиент:* ${booking.firstName}
*Телефон:* ${booking.phone}
*Услуга:* ${booking.service.name}
*Мастер:* ${booking.master.name}
*Дата:* ${formatDate(booking.date)}
*Время:* ${booking.time}`;

        await editMessage(chatId, callbackQuery.message.message_id, updatedText);
        await answerCallbackQuery(callbackQuery.id, `Запись ${statusText.toLowerCase()}`);

        // Emit event — notification service handles client notification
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
        console.error('Error handling callback:', error);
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
    if (update.callback_query) {
        await handleCallbackQuery(update.callback_query);
        return;
    }
    if (update.message) {
        await handleMessage(update);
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
