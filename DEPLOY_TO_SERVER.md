# Deploying Cita.kz to Production (159.69.28.60)

## Prerequisites
- SSH access to server: `root@159.69.28.60`
- Docker & Docker Compose installed on the server

## 1. Prepare Server
Connect to your server:
```bash
ssh root@159.69.28.60
```

## 2. Copy Files to Server
You need to copy the project files to the server. You can use SCP or Git.
Since you have a GitHub repository (`https://github.com/anurgaz/cita.git`), it's easiest to clone it on the server.

```bash
# On the server
mkdir -p /var/www/cita.kz
cd /var/www/cita.kz
git clone https://github.com/anurgaz/cita.git .
```

## 3. Configure Environment Variables
Create `.env` files based on examples.

**Backend (.env) for FastAPI (V2):**
Create `/var/www/cita.kz/backend_fastapi/.env`:
```env
# Database
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres_password_change_me
POSTGRES_DB=cita_db

# App
SECRET_KEY="your-super-secret-key-change-this"

# Third Party
TWOGIS_API_KEY="your-2gis-api-key"
TELEGRAM_BOT_TOKEN="your-telegram-bot-token"
RECAPTCHA_SECRET_KEY="your-recaptcha-secret"

# Domain
DOMAIN=cita.kz
```

**Backend (.env) for Node.js (legacy):**
Create `/var/www/cita.kz/backend/.env`:
```env
DATABASE_URL="postgresql://postgres:postgres@postgres:5432/cita_db?schema=public"
PORT=3001
JWT_SECRET="your-super-secret-key-change-this"
FRONTEND_URL="https://cita.kz"

# Twilio Configuration
TWILIO_ACCOUNT_SID="AC990b0a0242779913e6e3351c1ecdbd45"
TWILIO_AUTH_TOKEN="4e3c5dbe34a1eb3313430d3df4e7e5f1"
TWILIO_WHATSAPP_FROM="whatsapp:+14155238886"

# Telegram Configuration
TELEGRAM_BOT_TOKEN="7634912115:AAHXvWmWqBwSK6yCoamybxkUrNLnAfpbVh4"

```

**Frontend (.env):**
Create `/var/www/cita.kz/.env`:
```env
VITE_API_URL="https://cita.kz/api/v1"
# If frontend and backend are on the same domain behind Nginx, you can also use:
# VITE_API_URL="/api/v1"
```

## 4. Run with Docker Compose
We need a production `docker-compose.prod.yml`. Create it on the server:

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    container_name: cita-postgres
    restart: always
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres_password_change_me
      POSTGRES_DB: cita_db
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks:
      - cita-network

  backend:
    build: ./backend
    container_name: cita-backend
    restart: always
    ports:
      - "3001:3001"
    environment:
      - DATABASE_URL=postgresql://postgres:postgres_password_change_me@postgres:5432/cita_db?schema=public
      - JWT_SECRET=production_secret_key
      - PORT=3001
    depends_on:
      - postgres
    networks:
      - cita-network

  frontend:
    build: .
    container_name: cita-frontend
    restart: always
    ports:
      - "80:80"
    networks:
      - cita-network

networks:
  cita-network:

volumes:
  postgres_data:
```

*Note: You'll need a Dockerfile for the frontend to serve it via Nginx.*

## 5. Start Services
```bash
docker-compose -f docker-compose.prod.yml up -d --build
```

## 6. Run Migrations
```bash
docker exec -it cita-backend npx prisma migrate deploy
docker exec -it cita-backend npm run seed
```

## 7. Verify
Open `http://cita.kz/77771234567` in your browser.
