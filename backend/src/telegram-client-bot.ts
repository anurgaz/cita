// Telegram Client Bot for @micita_kz_bot
// Client-only bot for subscription and notifications
// Run: npx ts-node src/telegram-client-bot.ts
// PM2: pm2 start dist/telegram-client-bot.js --name cita-client-bot

import { PrismaClient } from '@prisma/client';
import { normalizePhone } from './utils/phone';

const prisma = new PrismaClient();

// @micita_kz_bot token
const TELEGRAM_BOT_TOKEN = process.env.CLIENT_BOT_TOKEN || '8204364437:AAEkGqYKsnHcrLExrgBJiG-nct263dU8VWE';
const TELEGRAM_API_URL = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`;

interface TelegramUpdate {
    update_id: number;
    message?: {
        message_id: number;
        from: {
            id: number;
            first_name: string;
        };
        chat: {
            id: number;
            type: string;
        };
        text?: string;
    };
    callback_query?: {
        id: string;
        from: {
            id: number;
            first_name: string;
        };
        message?: {
            message_id: number;
            chat: {
                id: number;
            };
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

// User states for conversation flow
const userStates: Map<number, { state: string; data?: Record<string, string> }> = new Map();

async function sendMessage(chatId: number, text: string, inlineKeyboard?: InlineKeyboardButton[][]): Promise<void> {
    try {
        const body: Record<string, unknown> = {
            chat_id: chatId,
            text: text,
            parse_mode: 'Markdown',
        };

        if (inlineKeyboard) {
            body.reply_markup = {
                inline_keyboard: inlineKeyboard,
            };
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

async function answerCallbackQuery(callbackQueryId: string, text?: string): Promise<void> {
    try {
        await fetch(`${TELEGRAM_API_URL}/answerCallbackQuery`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                callback_query_id: callbackQueryId,
                text: text,
            }),
        });
    } catch (error) {
        console.error('Error answering callback:', error);
    }
}

// Format date
function formatDate(date: Date): string {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}.${month}.${year}`;
}

// Format phone for display
function formatPhone(phone: string): string {
    return `+${phone.slice(0, 1)} ${phone.slice(1, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}`;
}

// Handle callback queries (button presses)
async function handleCallbackQuery(callbackQuery: TelegramUpdate['callback_query']): Promise<void> {
    if (!callbackQuery?.data || !callbackQuery.message) return;

    const chatId = callbackQuery.message.chat.id;
    const data = callbackQuery.data;

    if (data === 'subscribe_phone') {
        userStates.set(chatId, { state: 'awaiting_phone' });
        await answerCallbackQuery(callbackQuery.id);
        await sendMessage(chatId, `📱 *Подписка на уведомления*

Отправьте ваш номер телефона в формате:

\`77071234567\`

(11 цифр, без пробелов и дефисов)

Это должен быть тот же номер, который вы указываете при записи.`);
        return;
    }

    if (data === 'back_to_start') {
        userStates.delete(chatId);
        await answerCallbackQuery(callbackQuery.id);
        await showWelcome(chatId);
        return;
    }

    await answerCallbackQuery(callbackQuery.id);
}

// Show welcome message
async function showWelcome(chatId: number): Promise<void> {
    await sendMessage(chatId, `👋 *Добро пожаловать в MiCita!*

Бот для уведомлений о ваших записях.

После подписки вы будете получать уведомления когда:
✅ Ваша запись подтверждена
❌ Ваша запись отклонена
📝 Запись изменена или отменена

*Как подписаться:*
1. Создайте запись на cita.kz
2. Нажмите "Подписаться в Telegram"
3. Нажмите Start в этом боте
4. *Отправьте текст из поля ввода* (ID записи)

⬇️ *Если у вас предзаполнено поле ввода - просто отправьте его!*

Или нажмите кнопку ниже чтобы подписаться по номеру телефона:`, [
        [{ text: '📱 Подписаться по номеру телефона', callback_data: 'subscribe_phone' }]
    ]);
}

// Handle text messages
async function handleMessage(update: TelegramUpdate): Promise<void> {
    if (!update.message?.text) return;

    const chatId = update.message.chat.id;
    const text = update.message.text.trim();
    const firstName = update.message.from.first_name;

    // Check if user is in phone input state
    const userState = userStates.get(chatId);
    if (userState?.state === 'awaiting_phone' && !text.startsWith('/')) {
        const phone = normalizePhone(text);

        if (phone.length === 11) {
            try {
                await prisma.telegramSubscriber.upsert({
                    where: { phone },
                    update: { telegramChatId: String(chatId) },
                    create: { phone, telegramChatId: String(chatId) },
                });

                userStates.delete(chatId);

                await sendMessage(chatId, `✅ *Вы успешно подписались!*

📞 Телефон: ${formatPhone(phone)}

Теперь вы будете получать уведомления о статусе ваших записей на Cita.kz.

Чтобы отписаться: /unsubscribe`, [
                    [{ text: '◀️ В начало', callback_data: 'back_to_start' }]
                ]);

                console.log(`✅ [Client Bot] Subscribed: ${phone} -> ${chatId}`);
                return;
            } catch (error) {
                console.error('Error subscribing:', error);
                await sendMessage(chatId, '❌ Ошибка подписки. Попробуйте позже.');
                return;
            }
        } else {
            await sendMessage(chatId, `⚠️ Неверный формат номера.

Отправьте номер в формате: \`77071234567\`
(11 цифр, без пробелов)`);
            return;
        }
    }

    // /start command with booking deep link
    if (text.startsWith('/start')) {
        const parts = text.split(' ');

        // Deep link: booking_BOOKING_ID
        if (parts.length > 1 && parts[1].startsWith('booking_')) {
            const bookingId = parts[1].replace('booking_', '');

            try {
                const booking = await prisma.booking.findUnique({
                    where: { id: bookingId },
                    include: { business: true, service: true, master: true },
                });

                if (!booking) {
                    await sendMessage(chatId, `❌ Запись не найдена.

Возможно, она была удалена или ссылка устарела.`, [
                        [{ text: '◀️ В начало', callback_data: 'back_to_start' }]
                    ]);
                    return;
                }

                // Subscribe client using phone from booking
                await prisma.telegramSubscriber.upsert({
                    where: { phone: booking.phone },
                    update: { telegramChatId: String(chatId) },
                    create: { phone: booking.phone, telegramChatId: String(chatId) },
                });

                await sendMessage(chatId, `✅ *Вы подписались на уведомления!*

📍 *Салон:* ${booking.business.name}
✂️ *Услуга:* ${booking.service.name}
👨‍💼 *Мастер:* ${booking.master.name}
📅 *Дата:* ${formatDate(booking.date)}
🕐 *Время:* ${booking.time}

📞 Телефон: ${formatPhone(booking.phone)}

Теперь вы будете получать уведомления о статусе этой и всех будущих записей.

Чтобы отписаться: /unsubscribe`, [
                    [{ text: '◀️ В начало', callback_data: 'back_to_start' }]
                ]);

                console.log(`✅ [Client Bot] Subscribed via booking: ${booking.phone} -> ${chatId} (booking: ${bookingId})`);
                return;
            } catch (error) {
                console.error('Error subscribing via booking:', error);
                await sendMessage(chatId, '❌ Ошибка подписки. Попробуйте позже.', [
                    [{ text: '◀️ В начало', callback_data: 'back_to_start' }]
                ]);
                return;
            }
        }

        // Deep link: subscribe_PHONE
        if (parts.length > 1 && parts[1].startsWith('subscribe_')) {
            const phone = parts[1].replace('subscribe_', '');

            if (phone && phone.length === 11) {
                try {
                    await prisma.telegramSubscriber.upsert({
                        where: { phone },
                        update: { telegramChatId: String(chatId) },
                        create: { phone, telegramChatId: String(chatId) },
                    });

                    await sendMessage(chatId, `✅ *Вы успешно подписались!*

📞 Телефон: ${formatPhone(phone)}

Теперь вы будете получать уведомления о статусе ваших записей на Cita.kz.

Чтобы отписаться: /unsubscribe`, [
                        [{ text: '◀️ В начало', callback_data: 'back_to_start' }]
                    ]);

                    console.log(`✅ [Client Bot] Subscribed via link: ${phone} -> ${chatId}`);
                    return;
                } catch (error) {
                    console.error('Error subscribing via link:', error);
                    await sendMessage(chatId, '❌ Ошибка подписки. Попробуйте позже.', [
                        [{ text: '◀️ В начало', callback_data: 'back_to_start' }]
                    ]);
                    return;
                }
            }
        }

        // Regular /start - show welcome
        userStates.delete(chatId);
        await showWelcome(chatId);
        return;
    }

    // /help command
    if (text === '/help') {
        await sendMessage(chatId, `📖 *Справка MiCita Bot*

*Команды:*
/start - Начало работы
/subscribe ТЕЛЕФОН - Подписаться на уведомления
/unsubscribe - Отписаться от уведомлений
/status - Проверить статус подписки
/help - Показать эту справку

*Как это работает:*
1. Создайте запись на cita.kz
2. После записи нажмите "Подписаться в Telegram"
3. Получайте уведомления о статусе записи!

По вопросам: @anuar_nurgazyyev`);
        return;
    }

    // /subscribe PHONE command
    if (text.startsWith('/subscribe')) {
        const parts = text.split(/\s+/);
        if (parts.length < 2) {
            await sendMessage(chatId, `⚠️ Укажите номер телефона!

Пример: /subscribe 77071234567`);
            return;
        }

        const phone = normalizePhone(parts.slice(1).join(''));

        if (phone.length !== 11) {
            await sendMessage(chatId, `⚠️ Неверный формат номера.

Используйте формат: 77071234567`);
            return;
        }

        try {
            await prisma.telegramSubscriber.upsert({
                where: { phone },
                update: { telegramChatId: String(chatId) },
                create: { phone, telegramChatId: String(chatId) },
            });

            await sendMessage(chatId, `✅ *Вы успешно подписались!*

📞 Телефон: ${formatPhone(phone)}

Теперь вы будете получать уведомления о статусе ваших записей.

Чтобы отписаться: /unsubscribe`);

            console.log(`✅ [Client Bot] Subscribed: ${phone} -> ${chatId}`);

        } catch (error) {
            console.error('Error subscribing:', error);
            await sendMessage(chatId, '❌ Ошибка подписки. Попробуйте позже.');
        }
        return;
    }

    // /unsubscribe command
    if (text === '/unsubscribe') {
        try {
            const subscriber = await prisma.telegramSubscriber.findFirst({
                where: { telegramChatId: String(chatId) },
            });

            if (subscriber) {
                await prisma.telegramSubscriber.delete({
                    where: { id: subscriber.id },
                });
                await sendMessage(chatId, `✅ Вы отписались от уведомлений.

Чтобы подписаться снова, используйте /start`);
                console.log(`✅ [Client Bot] Unsubscribed: ${chatId}`);
            } else {
                await sendMessage(chatId, 'Вы не были подписаны на уведомления.');
            }
        } catch (error) {
            console.error('Error unsubscribing:', error);
            await sendMessage(chatId, '❌ Ошибка отписки. Попробуйте позже.');
        }
        return;
    }

    // /status command
    if (text === '/status') {
        try {
            const subscriber = await prisma.telegramSubscriber.findFirst({
                where: { telegramChatId: String(chatId) },
            });

            if (subscriber) {
                await sendMessage(chatId, `✅ *Вы подписаны на уведомления*

📞 Телефон: ${formatPhone(subscriber.phone)}

Вы будете получать уведомления о статусе записей на этот номер.`);
            } else {
                await sendMessage(chatId, `❌ Вы не подписаны на уведомления.

Используйте /start чтобы подписаться.`);
            }
        } catch (error) {
            console.error('Error checking status:', error);
            await sendMessage(chatId, '❌ Ошибка проверки статуса.');
        }
        return;
    }

    // Check if text looks like a booking UUID (cuid format)
    // CUIDs are typically 25 characters starting with 'c'
    if (text.length >= 20 && text.length <= 30 && /^[a-z0-9]+$/.test(text)) {
        try {
            const booking = await prisma.booking.findUnique({
                where: { id: text },
                include: { business: true, service: true, master: true },
            });

            if (booking) {
                // Subscribe client using phone from booking
                await prisma.telegramSubscriber.upsert({
                    where: { phone: booking.phone },
                    update: { telegramChatId: String(chatId) },
                    create: { phone: booking.phone, telegramChatId: String(chatId) },
                });

                await sendMessage(chatId, `✅ *Вы подписались на уведомления!*

📍 *Салон:* ${booking.business.name}
✂️ *Услуга:* ${booking.service.name}
👨‍💼 *Мастер:* ${booking.master.name}
📅 *Дата:* ${formatDate(booking.date)}
🕐 *Время:* ${booking.time}

📞 Телефон: ${formatPhone(booking.phone)}

🎉 *Теперь все уведомления будут приходить автоматически!*
При следующих записях (в том числе к другим салонам) вам не нужно будет повторно подписываться - бот сам пришлёт уведомления.

Чтобы отписаться: /unsubscribe`, [
                    [{ text: '◀️ В начало', callback_data: 'back_to_start' }]
                ]);

                console.log(`✅ [Client Bot] Subscribed via booking ID: ${booking.phone} -> ${chatId} (booking: ${text})`);
                return;
            }
        } catch (error) {
            console.error('Error checking booking ID:', error);
        }
    }

    // Unknown command
    await sendMessage(chatId, `Используйте /start для начала работы или /help для справки.

Если у вас есть ID записи - просто отправьте его сюда.`);
}

async function handleUpdate(update: TelegramUpdate): Promise<void> {
    if (update.callback_query) {
        await handleCallbackQuery(update.callback_query);
        return;
    }

    if (update.message) {
        await handleMessage(update);
        return;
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
    console.log('🔔 MiCita Client Bot (@micita_kz_bot) started');
    console.log('Listening for client subscriptions...');

    // Clear any pending updates
    try {
        await fetch(`${TELEGRAM_API_URL}/getUpdates?offset=-1`);
    } catch (e) {
        // Ignore
    }

    // Poll continuously
    while (true) {
        await pollUpdates();
    }
}

main().catch(console.error);
