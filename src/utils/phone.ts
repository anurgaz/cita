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
    // Пример: 701 722 18 93 -> 7701 722 18 93
    if (digits.length === 10) {
        digits = '7' + digits;
    }

    // Если ввели 7701... (11 цифр, начинается на 7) - оставляем как есть
    if (digits.length === 11 && digits.startsWith('7')) {
        return digits;
    }

    // Если не удалось нормализовать - возвращаем как есть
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

/**
 * Форматирует телефон во время ввода: 7xx-yyy-zz-nn
 * Используется для live-форматирования в полях ввода
 */
export function formatPhoneInput(phone: string): string {
    // Убираем все нецифровые символы
    let digits = phone.replace(/\D/g, '');

    // Если начинается с 8 - заменяем на 7
    if (digits.startsWith('8')) {
        digits = '7' + digits.slice(1);
    }

    // Если не начинается с 7 и есть цифры - добавляем 7
    if (digits.length > 0 && !digits.startsWith('7')) {
        digits = '7' + digits;
    }

    // Ограничиваем до 11 цифр
    digits = digits.slice(0, 11);

    // Форматируем: +7 701 722 18 93
    if (digits.length === 0) return '';
    if (digits.length === 1) return `+${digits}`;
    if (digits.length <= 4) return `+${digits[0]} ${digits.slice(1)}`;
    if (digits.length <= 7) return `+${digits[0]} ${digits.slice(1, 4)} ${digits.slice(4)}`;
    if (digits.length <= 9) return `+${digits[0]} ${digits.slice(1, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
    return `+${digits[0]} ${digits.slice(1, 4)} ${digits.slice(4, 7)} ${digits.slice(7, 9)} ${digits.slice(9)}`;
}

/**
 * Проверяет валидность телефонного номера
 * Возвращает true если номер содержит 11 цифр и начинается с 7
 */
export function isValidPhone(phone: string): boolean {
    const digits = phone.replace(/\D/g, '');
    // Нормализуем 8 -> 7
    let normalized = digits;
    if (digits.length === 11 && digits.startsWith('8')) {
        normalized = '7' + digits.slice(1);
    }
    if (digits.length === 10) {
        normalized = '7' + digits;
    }
    return normalized.length === 11 && normalized.startsWith('7');
}
