// Telegram Bot Polling Script
// Run separately: npx ts-node src/telegram-bot.ts
// Or add to PM2: pm2 start dist/telegram-bot.js --name cita-telegram-bot

import { PrismaClient } from '@prisma/client';
import { normalizePhone } from './utils/phone';
import {
    answerCallbackQuery,
    editTelegramMessage,
    sendBookingStatusToClient
} from './services/telegram.service';

const prisma = new PrismaClient();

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

let lastUpdateId = 0;

// User states for conversation flow
const userStates: Map<number, { state: string; data?: Record<string, string> }> = new Map();

interface InlineKeyboardButton {
    text: string;
    callback_data?: string;
    url?: string;
}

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

// Форматирование даты
function formatDate(date: Date): string {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}.${month}.${year}`;
}

// Обработка callback query (нажатие на кнопку)
async function handleCallbackQuery(callbackQuery: TelegramUpdate['callback_query']): Promise<void> {
    if (!callbackQuery?.data || !callbackQuery.message) return;

    const chatId = callbackQuery.message.chat.id;
    const messageId = callbackQuery.message.message_id;
    const data = callbackQuery.data;
    const firstName = callbackQuery.from.first_name;

    // Обработка выбора роли
    if (data === 'role_client') {
        userStates.set(chatId, { state: 'awaiting_phone' });
        await answerCallbackQuery(callbackQuery.id, 'Вы выбрали: Клиент');
        await sendMessage(chatId, `👤 *Вы выбрали: Клиент*

Чтобы получать уведомления о ваших записях, отправьте ваш номер телефона в формате:

\`77071234567\`

(без пробелов и дефисов)`);
        return;
    }

    if (data === 'role_provider') {
        userStates.delete(chatId);
        await answerCallbackQuery(callbackQuery.id, 'Вы выбрали: Поставщик');
        await sendMessage(chatId, `🏢 *Вы выбрали: Поставщик услуг*

🆔 *Ваш Chat ID:* \`${chatId}\`

*Инструкция:*
1. Зарегистрируйтесь на [cita.kz/hey](https://cita.kz/hey)
2. Войдите в панель управления
3. Откройте "Настройки" → "О бизнесе"
4. Вставьте Chat ID в поле "Telegram Chat ID"
5. Сохраните

После этого вы будете получать уведомления о новых записях прямо в Telegram!`, [
            [{ text: '🌐 Открыть cita.kz/hey', url: 'https://cita.kz/hey' }],
            [{ text: '◀️ Назад', callback_data: 'back_to_start' }]
        ]);
        return;
    }

    if (data === 'back_to_start') {
        userStates.delete(chatId);
        await answerCallbackQuery(callbackQuery.id);
        await sendMessage(chatId, `👋 *Добро пожаловать в Cita.kz!*

Выберите кто вы:`, [
            [{ text: '👤 Я КЛИЕНТ', callback_data: 'role_client' }],
            [{ text: '🏢 Я поставщик услуг', callback_data: 'role_provider' }]
        ]);
        return;
    }

    // Парсим callback_data: confirm_bookingId или reject_bookingId
    const [action, bookingId] = data.split('_');

    if (!['confirm', 'reject'].includes(action) || !bookingId) {
        await answerCallbackQuery(callbackQuery.id, 'Неизвестная команда');
        return;
    }

    try {
        // Находим букинг
        const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: { business: true, service: true, master: true },
        });

        if (!booking) {
            await answerCallbackQuery(callbackQuery.id, 'Запись не найдена');
            return;
        }

        // Проверяем, что это админ этого бизнеса
        if (booking.business.telegramChatId !== String(chatId)) {
            await answerCallbackQuery(callbackQuery.id, 'Нет доступа');
            return;
        }

        // Проверяем статус - может уже обработан
        if (booking.status !== 'pending') {
            await answerCallbackQuery(callbackQuery.id, 'Запись уже обработана');
            return;
        }

        const newStatus = action === 'confirm' ? 'confirmed' : 'cancelled';

        // Обновляем статус
        await prisma.booking.update({
            where: { id: bookingId },
            data: { status: newStatus },
        });

        // Уведомляем провайдера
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

        // Уведомляем клиента, если он подписан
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

        console.log(`✅ Booking ${bookingId} ${newStatus} by chat ${chatId}`);

    } catch (error) {
        console.error('Error handling callback:', error);
        await answerCallbackQuery(callbackQuery.id, 'Ошибка обработки');
    }
}

// Обработка текстовых сообщений
async function handleMessage(update: TelegramUpdate): Promise<void> {
    if (!update.message?.text) return;

    const chatId = update.message.chat.id;
    const text = update.message.text.trim();
    const firstName = update.message.from.first_name;

    // Проверяем состояние пользователя (ожидание телефона)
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

📞 Телефон: +${phone.slice(0, 1)} ${phone.slice(1, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}

Теперь вы будете получать уведомления о статусе ваших записей на Cita.kz.

Чтобы отписаться: /unsubscribe`, [
                    [{ text: '◀️ В начало', callback_data: 'back_to_start' }]
                ]);

                console.log(`✅ Client subscribed: ${phone} -> ${chatId}`);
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

    // Команда /start с параметром (deep link)
    if (text.startsWith('/start')) {
        const parts = text.split(' ');

        // Если есть параметр subscribe_PHONE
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

📞 Телефон: +${phone.slice(0, 1)} ${phone.slice(1, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}

Теперь вы будете получать уведомления о статусе ваших записей на Cita.kz.

Чтобы отписаться: /unsubscribe`, [
                        [{ text: '◀️ В начало', callback_data: 'back_to_start' }]
                    ]);

                    console.log(`✅ Client subscribed via deep link: ${phone} -> ${chatId}`);
                    return;
                } catch (error) {
                    console.error('Error subscribing via deep link:', error);
                    await sendMessage(chatId, '❌ Ошибка подписки. Попробуйте команду /subscribe ВАШ_ТЕЛЕФОН');
                    return;
                }
            }
        }

        // Обычный /start без параметра - показываем две кнопки
        userStates.delete(chatId);
        await sendMessage(chatId, `👋 *Добро пожаловать в Cita.kz!*

Сервис онлайн-записи на услуги.

Выберите кто вы:`, [
            [{ text: '👤 Я КЛИЕНТ', callback_data: 'role_client' }],
            [{ text: '🏢 Я поставщик услуг', callback_data: 'role_provider' }]
        ]);
        return;
    }

    // Команда /help
    if (text === '/help') {
        await sendMessage(chatId, `📖 *Справка Cita.kz Bot*

*Команды:*
/start - Начало работы и получение Chat ID
/subscribe ТЕЛЕФОН - Подписаться на уведомления о записях
/unsubscribe - Отписаться от уведомлений
/help - Показать эту справку

*Для владельцев бизнеса:*
Вы будете получать уведомления о новых записях с кнопками подтверждения/отклонения.

*Для клиентов:*
После подписки вы будете получать уведомления о статусе ваших записей.

По вопросам: @anuar_nurgazyyev`);
        return;
    }

    // Команда /subscribe ТЕЛЕФОН
    if (text.startsWith('/subscribe')) {
        const parts = text.split(/\s+/);
        if (parts.length < 2) {
            await sendMessage(chatId, `⚠️ Укажите номер телефона!

Пример: /subscribe 77071234567
или: /subscribe +7 707 123 4567`);
            return;
        }

        const phone = normalizePhone(parts.slice(1).join(''));

        if (phone.length !== 11) {
            await sendMessage(chatId, `⚠️ Неверный формат номера телефона.

Используйте формат: 77071234567 или +7 707 123 4567`);
            return;
        }

        try {
            // Создаем или обновляем подписку
            await prisma.telegramSubscriber.upsert({
                where: { phone },
                update: { telegramChatId: String(chatId) },
                create: { phone, telegramChatId: String(chatId) },
            });

            await sendMessage(chatId, `✅ *Вы успешно подписались!*

📞 Телефон: +${phone.slice(0, 1)} ${phone.slice(1, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}

Теперь вы будете получать уведомления о статусе ваших записей на Cita.kz.

Чтобы отписаться: /unsubscribe`);

            console.log(`✅ Client subscribed: ${phone} -> ${chatId}`);

        } catch (error) {
            console.error('Error subscribing:', error);
            await sendMessage(chatId, '❌ Ошибка подписки. Попробуйте позже.');
        }
        return;
    }

    // Команда /unsubscribe
    if (text === '/unsubscribe') {
        try {
            // Находим и удаляем подписку по chatId
            const subscriber = await prisma.telegramSubscriber.findFirst({
                where: { telegramChatId: String(chatId) },
            });

            if (subscriber) {
                await prisma.telegramSubscriber.delete({
                    where: { id: subscriber.id },
                });
                await sendMessage(chatId, '✅ Вы отписались от уведомлений.');
                console.log(`✅ Client unsubscribed: ${chatId}`);
            } else {
                await sendMessage(chatId, 'Вы не были подписаны на уведомления.');
            }
        } catch (error) {
            console.error('Error unsubscribing:', error);
            await sendMessage(chatId, '❌ Ошибка отписки. Попробуйте позже.');
        }
        return;
    }

    // Неизвестная команда
    await sendMessage(chatId, `Используйте /start для начала работы или /help для справки.`);
}

async function handleUpdate(update: TelegramUpdate): Promise<void> {
    // Обработка callback query (нажатие на кнопку)
    if (update.callback_query) {
        await handleCallbackQuery(update.callback_query);
        return;
    }

    // Обработка текстовых сообщений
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
    console.log('🤖 Cita.kz Telegram Bot started');
    console.log('Listening for messages and callbacks...');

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
