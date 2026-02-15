# Google Analytics Setup для Cita.kz

Google Analytics настроен только для **маркетинговых страниц**:
- ✅ `/hey` - Landing page
- ✅ `/register` - Регистрация бизнеса

## Шаг 1: Создать Google Analytics 4 Property

1. Перейдите на https://analytics.google.com/
2. Создайте новый аккаунт или выберите существующий
3. Нажмите **Admin** (Администратор) внизу слева
4. В колонке **Property** нажмите **Create Property** (Создать ресурс)
5. Заполните:
   - Property name: `Cita.kz`
   - Time zone: `(GMT+06:00) Almaty`
   - Currency: `Kazakhstani Tenge`
6. Нажмите **Next** → **Create**
7. Выберите платформу: **Web**
8. Укажите URL: `https://cita.kz`
9. Скопируйте **Measurement ID** (формат: `G-XXXXXXXXXX`)

## Шаг 2: Добавить Measurement ID в переменные окружения

### Local development (.env)

Создайте файл `.env` в корне проекта:

```bash
VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX
```

### Production (GitHub Secrets)

1. Перейдите в настройки репозитория: https://github.com/anurgaz/cita/settings/secrets/actions
2. Нажмите **New repository secret**
3. Name: `VITE_GA_MEASUREMENT_ID`
4. Value: `G-XXXXXXXXXX` (ваш Measurement ID)
5. Нажмите **Add secret**

### Production (на сервере)

Если деплой не через GitHub Actions, добавьте переменную на сервере:

```bash
ssh root@159.69.28.60
echo "VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX" >> /path/to/cita/.env
```

Затем пересоберите frontend:

```bash
cd /path/to/cita
npm run build
```

## Шаг 3: Обновить Vite конфигурацию (уже настроено)

В `vite.config.ts` уже настроена замена плейсхолдеров:

```typescript
define: {
  'import.meta.env.VITE_GA_MEASUREMENT_ID': JSON.stringify(
    process.env.VITE_GA_MEASUREMENT_ID || ''
  ),
}
```

## Шаг 4: Проверить что работает

После деплоя:

1. Откройте https://cita.kz/hey
2. Откройте DevTools → Console
3. Должны увидеть:
   - `✅ Google Analytics initialized: G-XXXXXXXXXX`
   - `📊 GA Page View: /hey`

4. В Google Analytics перейдите в **Reports** → **Realtime**
5. Должны увидеть активного пользователя

## Отслеживаемые события

### Автоматические:
- ✅ `page_view` - просмотр страниц /hey и /register

### Кастомные (можно добавить):
- `registration_started` - начало регистрации
- `registration_completed` - завершение регистрации
- `cta_clicked` - клик на CTA кнопки

## Добавление дополнительных событий

Пример в коде:

```typescript
import { analytics } from '../../utils/analytics';

// Трекинг клика на кнопку
const handleCTAClick = () => {
  analytics.event('cta_clicked', {
    button_text: 'Начать бесплатно',
    page: '/hey'
  });

  // ... ваш код
};

// Трекинг завершения регистрации
const handleRegistrationComplete = () => {
  analytics.event('registration_completed', {
    business_type: 'salon',
    services_count: services.length
  });
};
```

## Где НЕ используется Analytics

Analytics **НЕ** установлен на:
- ❌ `/my/:slug` - Админ-панель (приватная зона)
- ❌ `/:slug` - Страница бронирования клиента (приватная)
- ❌ `/superadmin` - SuperAdmin панель (приватная)

Это сделано намеренно для:
1. Приватности пользователей
2. Чистоты маркетинговых метрик
3. Соблюдения GDPR (только публичные страницы)

## Troubleshooting

### Analytics не инициализируется

**Проблема:** В консоли `⚠️ Google Analytics: No Measurement ID configured`

**Решение:**
1. Проверьте что переменная `VITE_GA_MEASUREMENT_ID` установлена
2. Убедитесь что используете формат `G-XXXXXXXXXX` (не `UA-XXXXXXXXX`)
3. Пересоберите проект: `npm run build`

### События не приходят в GA

**Проблема:** В Realtime нет данных

**Решение:**
1. Откройте DevTools → Network → Фильтр `google-analytics.com`
2. Должны видеть запросы к `collect?v=2`
3. Если запросов нет - проверьте console.log
4. Попробуйте в инкогнито (AdBlocker может блокировать)

## Security Note

⚠️ **НЕ коммитьте `.env` файл!**

Убедитесь что `.env` в `.gitignore`:

```gitignore
.env
.env.local
.env.production
```

Measurement ID не является секретом (он публичный в HTML), но лучше хранить конфигурацию централизованно.
