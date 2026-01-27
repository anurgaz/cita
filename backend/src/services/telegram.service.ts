const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '7634912115:AAHXvWmWqBwSK6yCoamybxkUrNLnAfpbVh4';
const TELEGRAM_API_URL = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`;

// Форматирование даты
function formatDate(date: Date): string {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}.${month}.${year}`;
}

interface BookingNotificationData {
    bookingId: string;
    customerPhone: string;
    customerName: string;
    businessName: string;
    serviceName: string;
    masterName: string;
    date: Date;
    time: string;
    price: number;
    address?: string;
    notes?: string;
}

interface BookingStatusData {
    status: string;
    businessName: string;
    serviceName: string;
    masterName: string;
    date: Date;
    time: string;
    isDeleted?: boolean;
}

interface TelegramResponse {
    ok: boolean;
    result?: any;
    description?: string;
}

// Отправка текстового сообщения через Telegram API
export async function sendTelegramMessage(chatId: string, text: string, inlineKeyboard?: any): Promise<boolean> {
    try {
        const body: any = {
            chat_id: chatId,
            text: text,
            parse_mode: 'Markdown',
        };

        if (inlineKeyboard) {
            body.reply_markup = { inline_keyboard: inlineKeyboard };
        }

        const response = await fetch(`${TELEGRAM_API_URL}/sendMessage`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
        });

        const result = await response.json() as TelegramResponse;

        if (result.ok) {
            console.log(`✅ Telegram message sent to ${chatId}`);
            return true;
        } else {
            console.error(`❌ Telegram API error:`, result.description || result);
            return false;
        }
    } catch (error) {
        console.error(`❌ Failed to send Telegram message to ${chatId}:`, error);
        return false;
    }
}

// Уведомление поставщику о новой записи с кнопками подтверждения
export async function sendNewBookingToProviderTelegram(
    chatId: string,
    data: BookingNotificationData
): Promise<boolean> {
    const message = `🎉 *Новая заявка на запись!*

👤 *Клиент:* ${data.customerName}
📞 *Телефон:* ${data.customerPhone}
✂️ *Услуга:* ${data.serviceName}
👨‍💼 *Мастер:* ${data.masterName}
📅 *Дата:* ${formatDate(data.date)}
🕐 *Время:* ${data.time}
💰 *Цена:* ${data.price} ₸
${data.notes ? `📝 *Комментарий:* ${data.notes}` : ''}

Подтвердите или отклоните запись:`;

    const inlineKeyboard = [
        [
            { text: '✅ Подтвердить', callback_data: `confirm_${data.bookingId}` },
            { text: '❌ Отклонить', callback_data: `reject_${data.bookingId}` }
        ]
    ];

    return sendTelegramMessage(chatId, message, inlineKeyboard);
}

// Уведомление клиенту (если у него есть Telegram chat ID)
export async function sendBookingConfirmationTelegram(
    chatId: string,
    data: BookingNotificationData
): Promise<boolean> {
    const message = `✅ *Вы записаны!*

📍 *Салон:* ${data.businessName}
✂️ *Услуга:* ${data.serviceName}
👨‍💼 *Мастер:* ${data.masterName}
📅 *Дата:* ${formatDate(data.date)}
🕐 *Время:* ${data.time}
💰 *Стоимость:* ${data.price} ₸

${data.address ? `📍 *Адрес:* ${data.address}` : ''}

Ждем вас! Если нужно отменить или перенести запись, свяжитесь с нами.`;

    return sendTelegramMessage(chatId, message);
}

// Уведомление клиенту о статусе записи
export async function sendBookingStatusToClient(
    chatId: string,
    data: BookingStatusData
): Promise<boolean> {
    let emoji = '📋';
    let statusText = 'обновлена';
    let footerText = '';

    if (data.status === 'confirmed') {
        emoji = '✅';
        statusText = 'подтверждена';
        footerText = 'Ждем вас!';
    } else if (data.status === 'cancelled') {
        emoji = '❌';
        if (data.isDeleted) {
            statusText = 'удалена';
            footerText = 'К сожалению, ваша запись была удалена администратором. Свяжитесь с салоном для записи на другое время.';
        } else {
            statusText = 'отклонена';
            footerText = 'Свяжитесь с салоном для записи на другое время.';
        }
    }

    const message = `${emoji} *Ваша запись ${statusText}!*

📍 *Салон:* ${data.businessName}
✂️ *Услуга:* ${data.serviceName}
👨‍💼 *Мастер:* ${data.masterName}
📅 *Дата:* ${formatDate(data.date)}
🕐 *Время:* ${data.time}

${footerText}`;

    return sendTelegramMessage(chatId, message);
}

// Отправка нового пароля
export async function sendPasswordResetTelegram(
    chatId: string,
    newPassword: string,
    businessName?: string
): Promise<boolean> {
    const message = `🔐 *Сброс пароля Cita*

Ваш новый пароль: \`${newPassword}\`

${businessName ? `Бизнес: ${businessName}` : ''}

⚠️ Рекомендуем сменить пароль после входа в систему.`;

    return sendTelegramMessage(chatId, message);
}

// Редактирование сообщения (для обновления кнопок после нажатия)
export async function editTelegramMessage(
    chatId: string,
    messageId: number,
    text: string
): Promise<boolean> {
    try {
        const response = await fetch(`${TELEGRAM_API_URL}/editMessageText`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id: chatId,
                message_id: messageId,
                text: text,
                parse_mode: 'Markdown',
            }),
        });

        const result = await response.json() as TelegramResponse;
        return result.ok;
    } catch (error) {
        console.error('Failed to edit message:', error);
        return false;
    }
}

// Ответ на callback query (чтобы убрать "часики" на кнопке)
export async function answerCallbackQuery(
    callbackQueryId: string,
    text?: string
): Promise<boolean> {
    try {
        const response = await fetch(`${TELEGRAM_API_URL}/answerCallbackQuery`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                callback_query_id: callbackQueryId,
                text: text,
            }),
        });

        const result = await response.json() as TelegramResponse;
        return result.ok;
    } catch (error) {
        console.error('Failed to answer callback:', error);
        return false;
    }
}

console.log('✅ Telegram service initialized (using direct API calls)');
