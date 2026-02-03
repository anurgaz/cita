# Анализ безопасности cita.kz

> Дата: 2026-02-03  
> Проект: https://github.com/anurgaz/cita  
> Production: cita.kz

---

## Часть 1. Фактический стек

### 1.1 Backend

| Параметр | Значение |
|----------|----------|
| Фреймворк | Express.js |
| Язык | TypeScript |
| Архитектура | Monolith (один `app.ts` + роуты) |

### 1.2 Работа с БД

| Параметр | Значение |
|----------|----------|
| ORM | Prisma 6.1 |
| Raw SQL | ❌ Не используется |
| Query Builder | ❌ Не используется |
| Валидация | Zod (на всех endpoints) |

### 1.3 PostgreSQL

| Параметр | Значение |
|----------|----------|
| Версия | 16 Alpine |
| Развёртывание | Тот же VPS |
| Пользователь | `postgres` (суперпользователь) ⚠️ |
| Доступ извне | Требует проверки firewall |

### 1.4 Аутентификация

| Параметр | Значение |
|----------|----------|
| Метод | JWT |
| Refresh tokens | ❌ Нет |
| Token expiry | 7 дней (admin), 24 часа (superadmin) |

#### Публичные endpoints (без auth):

| Endpoint | Назначение | Защита |
|----------|------------|--------|
| `POST /api/bookings/business/:slug` | Создание записи | reCAPTCHA v3 |
| `GET /api/bookings/status/:id` | Статус записи | — |
| `GET /api/bookings/business/:slug/slots` | Слоты | — |
| `POST /api/bookings/telegram-action/:id` | Telegram callback | chatId verification |
| `GET /api/business/slug/:slug` | Данные бизнеса | — |
| `GET /api/services/business/:slug` | Услуги | — |
| `GET /api/masters/business/:slug` | Мастера | — |
| `GET /api/schedule/business/:slug` | Расписание | — |
| `POST /api/auth/login` | Логин | — |
| `POST /api/auth/register` | Регистрация | reCAPTCHA v3 |

### 1.5 Роли (RBAC)

| Параметр | Значение |
|----------|----------|
| Модель | `Admin` → `Business` (1:1) |
| Проверка | Middleware `authenticateToken` |
| Изоляция | По `businessId` в каждом запросе |
| SuperAdmin | Отдельный JWT secret |

### 1.6 Инфраструктура

| Параметр | Значение |
|----------|----------|
| Web-сервер | nginx + HTTPS (Let's Encrypt) |
| Process Manager | PM2 |
| Docker | Есть docker-compose, но prod = PM2 |
| VPS | 1 сервер |
| Security headers | X-Frame-Options, X-Content-Type-Options, X-XSS-Protection |

### 1.7 Персональные данные (PII)

| Модель | Поля | Хранение |
|--------|------|----------|
| Booking | `firstName`, `phone`, `notes` | Plaintext |
| Business | `phone`, `email`, `address` | Plaintext |
| Admin | `email`, `password` | Email plaintext, пароль bcrypt |
| TelegramSubscriber | `phone`, `telegramChatId` | Plaintext |
| Subscription | `telegramChatId`, `contextRef` | Plaintext |

---

## Часть 2. Карта угроз

### 🔴 Критические

| Угроза | Файл:строка | Вероятность | Ущерб |
|--------|-------------|-------------|-------|
| JWT fallback secret | `auth.middleware.ts:22` | Средняя | Полный доступ ко всем аккаунтам |
| JWT fallback secret | `auth.routes.ts:84, 210` | Средняя | Полный доступ ко всем аккаунтам |
| SuperAdmin hardcoded creds | `superadmin.routes.ts:34-35` | Высокая (код в GitHub) | Полный доступ к платформе |
| DB superuser | docker-compose / .env | — | При компрометации — полный доступ к БД |

### 🟠 Средние

| Угроза | Описание | Вероятность | Ущерб |
|--------|----------|-------------|-------|
| Abuse booking формы | Спам-записи через публичный endpoint | Средняя | Нагрузка на БД, спам |
| Массовая выгрузка клиентов | SuperAdmin endpoints | Низкая (требует auth) | Все телефоны клиентов |
| Нет rate limiting | Все endpoints | Высокая | Брутфорс, DDoS |
| PII в plaintext | Таблицы Booking, Business | — | При утечке БД — полная компрометация |

### 🟢 Низкие (закрыто)

| Угроза | Статус | Причина |
|--------|--------|---------|
| SQL-инъекции | ✅ Защищено | Prisma ORM + Zod валидация |
| HTTPS | ✅ Работает | Let's Encrypt + nginx |
| Пароли plaintext | ✅ Защищено | bcrypt |
| XSS | ✅ Минимизировано | React + security headers |

---

## Часть 3. Решения под текущий стек

### 3.1 SQL-инъекции

| Статус | Описание |
|--------|----------|
| ✅ Защищено | Prisma автоматически параметризует все запросы |
| ✅ Защищено | Zod валидирует входные данные |
| 📋 Рекомендация | ESLint-правило: запретить `$queryRaw` / `$executeRaw` |

### 3.2 Шифрование данных

> **Рекомендация: НЕ внедрять field-level encryption сейчас**

| Причина |
|---------|
| Телефоны используются для поиска и отображения |
| Prisma не поддерживает transparent encryption |
| Высокая сложность, минимальный выигрыш |

**Вместо этого — защитить доступ к БД:**
- Ограниченный DB user (не `postgres`)
- Firewall: закрыть порт 5432 извне
- Шифрование бэкапов

### 3.3 Rate Limiting

```typescript
// app.ts
import rateLimit from 'express-rate-limit';

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 минут
    max: 20,
    message: { error: 'Too many attempts' }
});

const bookingLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 минута
    max: 10,
    message: { error: 'Too many bookings' }
});

app.use('/api/auth', authLimiter);
app.use('/api/bookings/business', bookingLimiter);
```

### 3.4 DB Role

```sql
-- Создать ограниченного пользователя
CREATE USER cita_app WITH PASSWORD 'strong-random-password';

-- Дать права только на нужное
GRANT CONNECT ON DATABASE booking_db TO cita_app;
GRANT USAGE ON SCHEMA public TO cita_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO cita_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO cita_app;

-- Для будущих таблиц
ALTER DEFAULT PRIVILEGES IN SCHEMA public 
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO cita_app;
```

### 3.5 Инструменты

| Инструмент | Статус | Почему |
|------------|--------|--------|
| express-rate-limit | ✅ Нужен | Простая интеграция, защита от брутфорса |
| helmet | ✅ Можно добавить | Доп. security headers |
| Vault | ❌ Не нужен | Оверкилл для 1 VPS |
| WAF | ❌ Не нужен | nginx + rate-limit достаточно |

---

## Часть 4. План внедрения

### Шаг 1: Срочно (сегодня, 30 мин)

| # | Действие | Риск | Эффект |
|---|----------|------|--------|
| 1 | Удалить fallback JWT secrets | Низкий | Критическая уязвимость закрыта |
| 2 | Удалить hardcoded superadmin credentials | Низкий | Пароль больше не в GitHub |
| 3 | Добавить проверку env при старте | Низкий | Fail-fast при неверной конфиге |

**Код:**
```typescript
// Вместо:
const secret = process.env.JWT_SECRET || 'your-secret-key';

// Использовать:
const secret = process.env.JWT_SECRET;
if (!secret) throw new Error('JWT_SECRET environment variable is required');
```

### Шаг 2: Эта неделя (1-2 часа)

| # | Действие | Риск | Эффект |
|---|----------|------|--------|
| 4 | Установить `express-rate-limit` | Низкий | Защита от брутфорса |
| 5 | Создать ограниченного DB user | Средний | Минимизация ущерба |
| 6 | Проверить firewall VPS | Нулевой | Закрыть порт 5432 |

### Шаг 3: Позже (optional)

| # | Действие | Когда |
|---|----------|-------|
| 7 | Audit logging | Если нужна история действий |
| 8 | Refresh tokens | Если нужен отзыв сессий |
| 9 | helmet middleware | Дополнительные headers |

---

## Открытые вопросы

1. **На проде используются реальные секреты в `.env` или fallback?**
2. **Порт 5432 открыт в firewall VPS?**
3. **SSH доступ — только по ключам или пароль разрешён?**

---

## Резюме

| Категория | Статус |
|-----------|--------|
| SQL-инъекции | ✅ Защищено (Prisma + Zod) |
| HTTPS | ✅ Работает |
| Пароли | ✅ bcrypt |
| JWT secrets в коде | 🔴 Требует исправления |
| SuperAdmin credentials | 🔴 Требует исправления |
| Rate limiting | 🟠 Отсутствует |
| DB user | 🟠 Используется superuser |
| PII encryption | 🟢 Не критично сейчас |
