# Настройка аналитики для production

## Yandex Metrika (уже настроено ✅)

### Счетчик: 106840940

Код счетчика уже добавлен в код проекта (`src/utils/analytics.ts`).

### Автоматические цели включены ✅

Yandex Metrika будет автоматически отслеживать:
- Клики по кнопкам
- Отправки форм
- Достижение целей (auto-goals)

### Дополнительные события (реализовано в коде):

Все эти события отправляются через `ym(106840940, 'reachGoal', eventName)`:

1. **business_registered** - регистрация бизнеса 🎯
2. **booking_created** - создание бронирования 🎯
3. **cta_click** - клик по CTA кнопкам
4. **demo_clicked** - клик по демо (client/provider)
5. **form_start** - начало заполнения формы
6. **form_submit** - отправка формы
7. **error** - ошибки приложения
8. **engagement** - время на странице
9. **scroll** - глубина скролла

## Добавление в GitHub Secrets

### 1. Перейти в настройки репозитория:
```
https://github.com/anurgaz/cita/settings/secrets/actions
```

### 2. Добавить секрет `VITE_YANDEX_METRIKA_ID`:
- Name: `VITE_YANDEX_METRIKA_ID`
- Value: `106840940`
- Click "Add secret"

### 3. Обновить `.github/workflows/deploy.yml`:

Найти секцию `Build Frontend` и убедиться что есть:

```yaml
- name: Install Dependencies & Build Frontend
  env:
    VITE_GA_MEASUREMENT_ID: ${{ secrets.VITE_GA_MEASUREMENT_ID }}
    VITE_RECAPTCHA_SITE_KEY: ${{ secrets.VITE_RECAPTCHA_SITE_KEY }}
    VITE_YANDEX_METRIKA_ID: ${{ secrets.VITE_YANDEX_METRIKA_ID }}  # ← Добавить
  run: |
    npm ci
    npm run build
```

### 4. После деплоя проверить:

Открыть https://cita.kz/hey и в консоли браузера должно быть:
```
✅ Google Analytics initialized: G-XXXXXXXXXX
✅ Yandex Metrika initialized: 106840940
```

## Google Analytics 4 (TODO)

### Создать GA4 property:

1. Перейти: https://analytics.google.com
2. Создать property для "cita.kz"
3. Получить Measurement ID (формат: G-XXXXXXXXXX)
4. Добавить в GitHub Secrets:
   - Name: `VITE_GA_MEASUREMENT_ID`
   - Value: `G-XXXXXXXXXX`

### Настроить конверсии в GA4:

После запуска отметить как конверсии:
- `business_registered`
- `booking_created`
- `purchase` (e-commerce)
- `sign_up` (регистрации)

## Проверка работы аналитики

### Yandex Metrika:
1. Открыть: https://metrika.yandex.ru/dashboard?id=106840940
2. Перейти в "Отчеты" → "Стандартные отчеты" → "Содержание"
3. Должны появиться визиты на cita.kz/hey

### События (Goals):
1. "Отчеты" → "Конверсии" → "Цели"
2. Должны появиться события: business_registered, booking_created и т.д.

### Webvisor:
1. "Отчеты" → "Стандартные отчеты" → "Вебвизор"
2. Можно смотреть записи сессий пользователей

## Tracking в коде

### Примеры использования:

```typescript
import { analytics } from '@/utils/analytics';

// Page view
analytics.pageView('/booking', 'Booking Page');

// Conversion events
analytics.trackBusinessRegistration({
  businessName: 'Салон красоты',
  email: 'test@example.com',
  phone: '+77001234567',
  slug: '7001234567'
});

analytics.trackBooking({
  businessSlug: '7001234567',
  serviceName: 'Стрижка',
  servicePrice: 5000,
  masterName: 'Иван',
  date: '2026-02-20',
  time: '14:00'
});

// CTA clicks
analytics.trackCTAClick('create_schedule', 'hero');

// Demo clicks
analytics.trackDemoClick('client'); // or 'provider'

// Errors
analytics.trackError('api_error', 'Failed to fetch', false);
```

## Дополнительные возможности

### User ID tracking:
```typescript
// После логина
analytics.setUserId(user.id);
```

### User properties:
```typescript
analytics.setUserProperties({
  user_role: 'business_owner',
  subscription: 'free',
  business_category: 'beauty_salon'
});
```

### Scroll tracking:
```typescript
// При достижении 75% страницы
analytics.trackScrollDepth(75);
```

## Метрики успеха

После запуска отслеживать:

1. **Конверсия регистраций**: visitors → business_registered
2. **Конверсия бронирований**: visitors → booking_created
3. **CTR демо**: demo_clicked / page_views
4. **Bounce rate**: % отказов на /hey
5. **Time on page**: среднее время на странице
6. **User flow**: путь пользователя до конверсии

## Support

Если возникли проблемы:
1. Проверить консоль браузера на ошибки
2. Убедиться что secrets добавлены в GitHub
3. Проверить что переменные передаются в build процесс
4. Открыть Yandex Metrika и проверить поступление данных
