/**
 * Нормализует телефонный номер к формату 7XXXXXXXXXX
 * Принимает: +7..., 8..., 7..., просто цифры
 * Возвращает: 7XXXXXXXXXX (11 цифр)
 */
export function normalizePhone(phone: string): string {
    // Убираем все нецифровые символы
    let digits = phone.replace(/\D/g, '');

    // Если начинается с 8 и длина 11 - заменяем на 7
    if (digits.length === 11 && digits.startsWith('8')) {
        digits = '7' + digits.slice(1);
    }

    // Если длина 10 (без кода страны) - добавляем 7
    if (digits.length === 10) {
        digits = '7' + digits;
    }

    // Если начинается с + (уже убрали), проверяем формат
    // Должно быть 11 цифр начиная с 7
    if (digits.length === 11 && digits.startsWith('7')) {
        return digits;
    }

    // Если не удалось нормализовать - возвращаем как есть (только цифры)
    return digits;
}

/**
 * Форматирует телефон для отображения: +7 (XXX) XXX-XX-XX
 */
export function formatPhoneDisplay(phone: string): string {
    const normalized = normalizePhone(phone);
    if (normalized.length === 11) {
        return `+${normalized[0]} (${normalized.slice(1, 4)}) ${normalized.slice(4, 7)}-${normalized.slice(7, 9)}-${normalized.slice(9, 11)}`;
    }
    return phone;
}
