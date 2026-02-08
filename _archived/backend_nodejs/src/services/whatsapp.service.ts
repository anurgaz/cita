import Twilio from 'twilio';

const accountSid = process.env.TWILIO_ACCOUNT_SID || 'AC990b0a0242779913e6e3351c1ecdbd45';
const authToken = process.env.TWILIO_AUTH_TOKEN || '4e3c5dbe34a1eb3313430d3df4e7e5f1';
const whatsappFrom = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886';

const client = Twilio(accountSid, authToken);

// Форматирование номера для WhatsApp
function formatPhoneForWhatsApp(phone: string): string {
    // Убираем все нецифровые символы
    let cleaned = phone.replace(/\D/g, '');

    // Добавляем код страны если нужно
    if (cleaned.startsWith('8') && cleaned.length === 11) {
        cleaned = '7' + cleaned.slice(1);
    }

    return `whatsapp:+${cleaned}`;
}

// Форматирование даты
function formatDate(date: Date): string {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}.${month}.${year}`;
}

interface BookingNotificationData {
    customerPhone: string;
    customerName: string;
    businessName: string;
    serviceName: string;
    masterName: string;
    date: Date;
    time: string;
    price: number;
    address?: string;
}

interface PasswordResetData {
    phone: string;
    newPassword: string;
    businessName?: string;
}

// Отправка уведомления о записи клиенту
export async function sendBookingNotification(data: BookingNotificationData): Promise<boolean> {
    try {
        const message = `🎉 *Вы успешно записаны!*

📍 *${data.businessName}*

👤 Клиент: ${data.customerName}
✂️ Услуга: ${data.serviceName}
👨‍💼 Мастер: ${data.masterName}
📅 Дата: ${formatDate(data.date)}
🕐 Время: ${data.time}
💰 Стоимость: ${data.price} ₸
${data.address ? `📍 Адрес: ${data.address}` : ''}

Ждём вас! Если нужно отменить или перенести запись, свяжитесь с нами.`;

        await client.messages.create({
            from: whatsappFrom,
            to: formatPhoneForWhatsApp(data.customerPhone),
            body: message,
        });

        console.log(`✅ WhatsApp notification sent to ${data.customerPhone}`);
        return true;
    } catch (error) {
        console.error('❌ Failed to send WhatsApp notification:', error);
        return false;
    }
}

// Отправка нового пароля поставщику
export async function sendPasswordReset(data: PasswordResetData): Promise<boolean> {
    try {
        const message = `🔐 *Сброс пароля Cita*

Ваш новый пароль: *${data.newPassword}*

${data.businessName ? `Бизнес: ${data.businessName}` : ''}

⚠️ Рекомендуем сменить пароль после входа в систему.

Если вы не запрашивали сброс пароля, проигнорируйте это сообщение.`;

        await client.messages.create({
            from: whatsappFrom,
            to: formatPhoneForWhatsApp(data.phone),
            body: message,
        });

        console.log(`✅ Password reset sent to ${data.phone}`);
        return true;
    } catch (error) {
        console.error('❌ Failed to send password reset:', error);
        return false;
    }
}

// Уведомление поставщику о новой записи
export async function sendNewBookingToProvider(
    providerPhone: string,
    data: BookingNotificationData
): Promise<boolean> {
    try {
        const message = `📢 *Новая запись!*

👤 Клиент: ${data.customerName}
📞 Телефон: ${data.customerPhone}
✂️ Услуга: ${data.serviceName}
👨‍💼 Мастер: ${data.masterName}
📅 Дата: ${formatDate(data.date)}
🕐 Время: ${data.time}
💰 Стоимость: ${data.price} ₸

Откройте панель управления для подтверждения.`;

        await client.messages.create({
            from: whatsappFrom,
            to: formatPhoneForWhatsApp(providerPhone),
            body: message,
        });

        console.log(`✅ New booking notification sent to provider ${providerPhone}`);
        return true;
    } catch (error) {
        console.error('❌ Failed to notify provider:', error);
        return false;
    }
}
