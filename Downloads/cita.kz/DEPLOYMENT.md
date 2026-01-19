# 🚀 Локальное развертывание

## Требования

- Docker Desktop
- Node.js 18+ (для разработки фронтенда)
- npm или pnpm

## Быстрый старт с Docker

### 1. Запустить базу данных
```powershell
docker-compose up -d postgres
```

### 2. Установить зависимости бэкенда
```powershell
cd backend
npm install
```

### 3. Применить миграции и добавить тестовые данные
```powershell
npm run migrate
npm run seed
```

### 4. Запустить бэкенд (режим разработки)
```powershell
npm run dev
```

Backend будет доступен на http://localhost:3001

### 5. В новом терминале запустить фронтенд
```powershell
cd ..
npm install
npm run dev
```

Frontend будет доступен на http://localhost:5173

## Вход в админ-панель

- **Email:** admin@cita.kz
- **Password:** admin123

## Управление Docker

### Запустить все сервисы
```powershell
docker-compose up -d
```

### Остановить все сервисы
```powershell
docker-compose down
```

### Просмотр логов
```powershell
docker-compose logs -f backend
```

### Очистить базу данных
```powershell
docker-compose down -v
```

## Prisma Studio (GUI для базы данных)

```powershell
cd backend
npm run studio
```

Откроется на http://localhost:5555

## Переменные окружения

Скопируйте `.env.example` в `.env` и настройте:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/booking_db?schema=public
PORT=3001
JWT_SECRET=your-secret-key
FRONTEND_URL=http://localhost:5173
```

## Структура проекта

```
cita.kz/
├── backend/                 # Backend API
│   ├── prisma/             # Схема БД и миграции
│   ├── src/
│   │   ├── routes/         # API маршруты
│   │   ├── middleware/     # Middleware
│   │   └── server.ts       # Главный файл
│   └── package.json
├── src/                    # Frontend
│   ├── app/
│   │   └── components/
│   └── services/           # API клиент
├── docker-compose.yml      # Docker конфигурация
└── package.json
```

## API Endpoints

См. [API.md](./API.md) для полной документации API.

## Troubleshooting

### Порт уже занят
Если порт 5432 или 3001 занят, измените в `docker-compose.yml`:
```yaml
ports:
  - "5433:5432"  # Изменить левую часть
```

### Ошибки миграции
Очистите базу и примените миграции заново:
```powershell
docker-compose down -v
docker-compose up -d postgres
cd backend
npm run migrate
npm run seed
```
