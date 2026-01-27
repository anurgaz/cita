// Telegram Provider Bot for @citakz_bot
// Provider-only bot for receiving booking notifications
// Run: npx ts-node src/telegram-bot.ts
// PM2: pm2 start dist/telegram-bot.js --name cita-provider-bot

import { PrismaClient } from '@prisma/client';
import {
    answerCallbackQuery,
    editTelegramMessage,
    sendBookingStatusToClient
} from './services/telegram.service';

const prisma = new PrismaClient();

// @citakz_bot token
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '7634912115:AAHXvWmWqBwSK6yCoamybxkUrNLnAfpbVh4';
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

// Format date
function formatDate(date: Date): string {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}.${month}.${year}`;
}

// Handle callback queries (confirm/reject booking buttons)
async function handleCallbackQuery(callbackQuery: TelegramUpdate['callback_query']): Promise<void> {
    if (!callbackQuery?.data || !callbackQuery.message) return;

    const chatId = callbackQuery.message.chat.id;
    const data = callbackQuery.data;

    // Parse callback_data: confirm_bookingId or reject_bookingId
    const [action, bookingId] = data.split('_');

    if (!['confirm', 'reject'].includes(action) || !bookingId) {
        await answerCallbackQuery(callbackQuery.id, 'Неизвестная команда');
        return;
    }

    try {
        // Find booking
        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: { business: true, service: true, master: true },
        });

        if (!booking) {
            await answerCallbackQuery(callbackQuery.id, 'Запись не найдена');
            return;
        }

        // Verify this is the business admin
        if (booking.business.telegramChatId !== String(chatId)) {
            await answerCallbackQuery(callbackQuery.id, 'Нет доступа');
            return;
        }

        // Check if already processed
        if (booking.status !== 'pending') {
            await answerCallbackQuery(callbackQuery.id, 'Запись уже обработана');
            return;
        }

        const newStatus = action === 'confirm' ? 'confirmed' : 'cancelled';

        // Update booking status
        await prisma.booking.update({
            where: { id: bookingId },
            data: { status: newStatus },
        });

        // Notify provider
        const statusEmoji = action === 'confirm' ? '✅' : '❌';
        const statusText = action === 'confirm' ? 'ПОДТВЕРЖДЕНА' : 'ОТКЛОНЕНА';

        const updatedText = `${statusEmoji} *Запись ${statusText}*

👤 *Клиент:* ${booking.firstName}
📞 *Телефон:* ${booking.phone}
✂️ *Услуга:* ${booking.service.name}
👨‍💼 *Мастер:* ${booking.master.name}
📅 *Дата:* ${formatDate(booking.date)}
🕐 *Время:* ${booking.time}`;

        await editTelegramMessage(String(chatId), callbackQuery.message.message_id, updatedText);
        await answerCallbackQuery(callbackQuery.id, `Запись ${statusText.toLowerCase()}`);

        // Notify client if subscribed
        const subscriber = await prisma.telegramSubscriber.findUnique({
            where: { phone: booking.phone },
        });

        if (subscriber) {
            await sendBookingStatusToClient(subscriber.telegramChatId, {
                status: newStatus,
                businessName: booking.business.name,
                serviceName: booking.service.name,
                masterName: booking.master.name,
                date: booking.date,
                time: booking.time,
            });
        }

        console.log(`✅ [Provider Bot] Booking ${bookingId} ${newStatus} by chat ${chatId}`);

    } catch (error) {
        console.error('Error handling callback:', error);
        await answerCallbackQuery(callbackQuery.id, 'Ошибка обработки');
    }
}

// Handle text messages
async function handleMessage(update: TelegramUpdate): Promise<void> {
    if (!update.message?.text) return;

    const chatId = update.message.chat.id;
    const text = update.message.text.trim();

    // /start command
    if (text === '/start' || text.startsWith('/start ')) {
        await sendMessage(chatId, `🏢 *Cita.kz - Бот для поставщиков услуг*

Этот бот предназначен для владельцев бизнеса.

🆔 *Ваш Chat ID:* \`${chatId}\`

*Как подключить уведомления:*
1. Зарегистрируйтесь на [cita.kz/hey](https://cita.kz/hey)
2. Войдите в панель управления
3. Откройте "Настройки" → "О бизнесе"
4. Вставьте Chat ID в поле "Telegram Chat ID"
5. Сохраните настройки

После этого вы будете получать уведомления о новых записях с кнопками подтверждения/отклонения прямо в Telegram!

*Для клиентов:*
Если вы клиент и хотите получать уведомления о своих записях, используйте бот @micita_kz_bot`, [
            [{ text: '🌐 Открыть cita.kz/hey', url: 'https://cita.kz/hey' }],
            [{ text: '👤 Бот для клиентов', url: 'https://t.me/micita_kz_bot' }]
        ]);
        return;
    }

    // /help command
    if (text === '/help') {
        await sendMessage(chatId, `📖 *Справка Cita.kz Provider Bot*

Этот бот предназначен для поставщиков услуг (салоны, мастера и т.д.)

*Возможности:*
- Получение уведомлений о новых записях
- Подтверждение/отклонение записей одним нажатием
- Уведомление клиента о статусе записи

*Настройка:*
1. Скопируйте ваш Chat ID (команда /start)
2. Вставьте его в настройках бизнеса на cita.kz

🆔 *Ваш Chat ID:* \`${chatId}\`

*Для клиентов:*
Используйте @micita_kz_bot

По вопросам: @anuar_nurgazyyev`);
        return;
    }

    // /id command - just show Chat ID
    if (text === '/id') {
        await sendMessage(chatId, `🆔 *Ваш Chat ID:* \`${chatId}\`

Скопируйте и вставьте в настройки бизнеса на cita.kz`);
        return;
    }

    // Unknown command
    await sendMessage(chatId, `🏢 Это бот для поставщиков услуг Cita.kz

🆔 *Ваш Chat ID:* \`${chatId}\`

Используйте /start для инструкций или /help для справки.

*Для клиентов:* @micita_kz_bot`);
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
    console.log('🏢 Cita.kz Provider Bot (@citakz_bot) started');
    console.log('Listening for booking confirmations...');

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
