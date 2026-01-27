# API Endpoints

Base URL: `http://localhost:3001/api`

## Authentication

### POST /auth/login
Login as admin.

**Request:**
```json
{
  "email": "admin@cita.kz",
  "password": "admin123"
}
```

**Response:**
```json
{
  "token": "jwt-token-here",
  "admin": {
    "id": "uuid",
    "email": "admin@cita.kz",
    "name": "Администратор"
  }
}
```

## Services

### GET /services
Get all services (public).

**Response:**
```json
[
  {
    "id": "uuid",
    "name": "Стрижка женская",
    "duration": 60,
    "price": 5000,
    "description": "Профессиональная стрижка"
  }
]
```

### POST /services
Create service (requires auth).

**Headers:** `Authorization: Bearer {token}`

**Request:**
```json
{
  "name": "Новая услуга",
  "duration": 30,
  "price": 3000,
  "description": "Описание"
}
```

### PUT /services/:id
Update service (requires auth).

### DELETE /services/:id
Delete service (requires auth).

## Masters

### GET /masters
Get all masters (public).

**Response:**
```json
[
  {
    "id": "uuid",
    "name": "Айгерим",
    "services": [...]
  }
]
```

### POST /masters
Create master (requires auth).

**Request:**
```json
{
  "name": "Новый мастер",
  "serviceIds": ["service-uuid-1", "service-uuid-2"]
}
```

## Bookings

### GET /bookings
Get all bookings (public).

### POST /bookings
Create booking (public).

**Request:**
```json
{
  "firstName": "Иван",
  "phone": "+77771234567",
  "notes": "Заметки",
  "date": "2026-01-20",
  "time": "14:00",
  "serviceId": "service-uuid",
  "masterId": "master-uuid"
}
```

**Response:**
```json
{
  "id": "uuid",
  "firstName": "Иван",
  "status": "pending",
  "service": {...},
  "master": {...}
}
```

### PATCH /bookings/:id
Update booking status (requires auth).

**Request:**
```json
{
  "status": "confirmed"
}
```

## Schedule

### GET /schedule
Get schedule (public).

### PUT /schedule/:id
Update schedule (requires auth).

## Business

### GET /business
Get business info (public).

### PUT /business
Update business info (requires auth).

## Default Admin Credentials

- **Email:** admin@cita.kz
- **Password:** admin123
