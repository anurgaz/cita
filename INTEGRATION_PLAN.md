# План интеграции Frontend с Backend

## Текущий статус
- ✅ Backend API полностью готов и работает
- ✅ Frontend UI компоненты готовы
- ❌ Frontend НЕ подключён к реальному API (использует mock-данные)

## Шаги интеграции

### Шаг 1: Обновить API сервис (src/services/api.ts)
Добавить публичные endpoints для клиентов:
- `getBusinessBySlug(slug)` - GET /api/business/slug/:slug
- `getServicesBySlug(slug)` - GET /api/services/business/:slug
- `getMastersBySlug(slug)` - GET /api/masters/business/:slug
- `getScheduleBySlug(slug)` - GET /api/schedule/business/:slug
- `getBusySlots(slug, date)` - GET /api/bookings/business/:slug/slots
- `createPublicBooking(slug, data)` - POST /api/bookings/business/:slug

### Шаг 2: Подключить LoginPage к API
Файл: src/app/components/LoginPage.tsx (или аналог)
- Вызывать authAPI.login(email, password)
- Сохранять токен в localStorage
- Редирект на админку после успешного входа

### Шаг 3: Подключить ProviderSetup к API
Файл: src/app/components/ProviderSetup.tsx
- Вызывать POST /api/auth/register с данными формы
- Сохранять токен после регистрации
- Редирект на админку

### Шаг 4: Подключить BookingPage - загрузка данных
Файл: src/app/components/BookingPage.tsx (и дочерние)
- При монтировании загружать данные бизнеса по slug из URL
- Передавать реальные услуги и мастеров в MasterServiceStep
- Загружать занятые слоты для DateTimeStep

### Шаг 5: Подключить создание бронирования
- При подтверждении вызывать createPublicBooking()
- Показывать успех/ошибку пользователю

### Шаг 6: Тест и деплой
- Проверить полный flow регистрации провайдера
- Проверить полный flow бронирования клиента
- Задеплоить на продакшн

## Ключевые файлы

### Backend (уже готов):
- backend/src/routes/auth.routes.ts - регистрация/логин
- backend/src/routes/bookings.routes.ts - бронирования
- backend/src/routes/business.routes.ts - инфо бизнеса
- backend/src/routes/services.routes.ts - услуги
- backend/src/routes/masters.routes.ts - мастера

### Frontend (требует интеграции):
- src/services/api.ts - API клиент
- src/app/components/LoginPage.tsx - логин
- src/app/components/ProviderSetup.tsx - регистрация
- src/app/components/BookingPage.tsx - страница бронирования
- src/app/components/MasterServiceStep.tsx - выбор услуги
- src/app/components/DateTimeStep.tsx - выбор времени
- src/app/components/CustomerInfoStep.tsx - данные клиента

## API Endpoints Reference

### Публичные (без авторизации):
```
GET  /api/business/slug/:slug - инфо о бизнесе
GET  /api/services/business/:slug - услуги
GET  /api/masters/business/:slug - мастера
GET  /api/schedule/business/:slug - расписание
GET  /api/bookings/business/:slug/slots?date=YYYY-MM-DD - занятые слоты
POST /api/bookings/business/:slug - создать бронь
```

### Авторизация:
```
POST /api/auth/register - регистрация провайдера
POST /api/auth/login - вход
POST /api/auth/reset-password - сброс пароля
```

### Приватные (требуют Bearer token):
```
GET/POST/PUT/DELETE /api/services - CRUD услуг
GET/POST/PUT/DELETE /api/masters - CRUD мастеров
GET/PATCH/DELETE /api/bookings - управление бронями
GET/PUT /api/business - инфо бизнеса
GET/PUT /api/schedule - расписание
```
