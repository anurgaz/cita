import TelegramBot from 'node-telegram-bot-api';

const token = process.env.TELEGRAM_BOT_TOKEN || '7634912115:AAHXvWmWqBwSK6yCoamybxkUrNLnAfpbVh4';
const isEnabled = !!token;

let bot: TelegramBot | null = null;

if (isEnabled) {
    try {
        // Включаем polling только в dev режиме или отдельным процессом
        // Для продакшена лучше использовать Webhook, но для простоты начнем с polling (или просто отправки)
        bot = new TelegramBot(token, { polling: false });
        console.log('✅ Telegram bot initialized');
    } catch (error) {
        console.error('❌ Failed to initialize Telegram bot:', error);
    }
}

interface NotificationData {
    to: string; // Chat ID
    message: string;
}

// Отправка текстового сообщения
export async function sendTelegramMessage(chatId: string, text: string): Promise<boolean> {
    if (!bot) return false;

    try {
        await bot.sendMessage(chatId, text, { parse_mode: 'Markdown' });
        console.log(`✅ Telegram message sent to ${chatId}`);
        return true;
    } catch (error) {
        console.error(`❌ Failed to send Telegram message to ${chatId}:`, error);
        return false;
    }
}

// Форматирование сообщения о записи
export function formatBookingMessage(data: any): string {
    return `🎉 *Новая запись!*

👤 *Клиент:* ${data.customerName}
📞 *Телефон:* ${data.customerPhone}
✂️ *Услуга:* ${data.serviceName}
👨‍💼 *Мастер:* ${data.masterName}
📅 *Дата:* ${data.date}
🕐 *Время:* ${data.time}
💰 *Цена:* ${data.price} ₸
${data.notes ? `📝 *Комментарий:* ${data.notes}` : ''}`;
}

// Форматирование сообщения для клиента
export function formatClientConfirmationMessage(data: any): string {
    return `✅ *Вы записаны!*

📍 *Салон:* ${data.businessName}
✂️ *Услуга:* ${data.serviceName}
📅 *Дата:* ${data.date}
🕐 *Время:* ${data.time}
👨‍💼 *Мастер:* ${data.masterName}

📍 *Адрес:* ${data.address || 'Уточните у администратора'}

Ждем вас!`;
}
