# 🚀 Production Seed Guide

## Запуск seed-скрипта на production (cita.kz)

### Способ 1: Через SuperAdmin API Endpoint (Рекомендуется)

#### Шаг 1: Получить SuperAdmin токен

```bash
curl -X POST https://cita.kz/api/v1/superadmin/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "ваш_superadmin_email",
    "password": "ваш_superadmin_пароль"
  }'
```

**Ответ:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "admin": {...}
}
```

Сохраните `token` из ответа.

#### Шаг 2: Запустить seed

```bash
# Скопируйте token из предыдущего шага
TOKEN="ваш_токен_здесь"

curl -X POST https://cita.kz/api/v1/superadmin/seed-demo \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "business_slug": "7017017001"
  }'
```

**Ответ при успехе:**
```json
{
  "status": "success",
  "message": "Demo data successfully seeded",
  "business_slug": "7017017001",
  "stats": {
    "categories": 2,
    "services": 8,
    "masters": 3
  }
}
```

#### Шаг 3: Проверить результат

Откройте в браузере:
```
https://cita.kz/my/7017017001
```

Залогиньтесь:
- Email: `anuar@gmail.com`
- Password: `111111`

Перейдите в разделы:
- ✅ **Услуги** - должно быть 8 услуг в 2 категориях
- ✅ **Мастера** - должно быть 3 мастера
- ✅ **Расписание** - у каждого мастера должен быть график

---

### Способ 2: Через SSH на сервере

Если есть SSH доступ к production серверу:

```bash
# 1. Подключиться к серверу
ssh user@your-server

# 2. Перейти в директорию проекта
cd /path/to/cita/backend

# 3. Запустить seed через Docker
docker-compose exec backend python seed.py 7017017001

# Или если backend не в Docker:
python3 seed.py 7017017001
```

---

## ⚠️ Важные замечания

### Rate Limiting
- Endpoint `/superadmin/seed-demo` ограничен: **1 запрос в час**
- Это защита от случайного повторного запуска
- Если нужно запустить повторно, подождите 1 час или используйте SSH метод

### Idempotent (Безопасность)
Скрипт **idempotent** - можно запускать многократно:
- ✅ Существующие категории/услуги/мастера **НЕ дублируются**
- ✅ Цены и описания услуг **обновляются** при повторном запуске
- ✅ Связи мастер-услуга добавляются только если отсутствуют

### Что будет создано

| Сущность | Количество | Детали |
|----------|------------|--------|
| Категории | 2 | Стрижки, Окрашивание |
| Услуги | 8 | От 10,400₸ до 36,400₸ |
| Мастера | 3 | Анна, Мария, Дмитрий |
| Связи | 14 | Мастер → Услуга |
| Расписания | 16 | График по дням недели |

**Итого:** ~43 записи в БД

---

## 🔧 Troubleshooting

### "Business '7017017001' does not exist"

**Решение:** Скрипт автоматически создаст business если его нет.

Если вы хотите использовать другой slug:
```json
{
  "business_slug": "ваш-slug-здесь"
}
```

### "Rate limit exceeded"

**Причина:** Превышен лимит 1 запрос/час

**Решение:**
- Подождите 1 час
- Или используйте SSH метод (Способ 2)

### "Invalid credentials"

**Причина:** Неверный SuperAdmin email или пароль

**Решение:**
- Проверьте переменные окружения на сервере:
  - `SUPERADMIN_EMAIL`
  - `SUPERADMIN_PASSWORD_HASH`
- Убедитесь что используете правильные credentials

### Данные не появляются

**Причина:** Возможно ошибка в процессе seeding

**Решение:**
1. Проверьте логи backend:
   ```bash
   docker-compose logs backend --tail=100
   ```
2. Проверьте что БД доступна
3. Попробуйте запустить через SSH для детального лога

---

## 📊 Проверка что данные создались

### Через API

```bash
# Получить список услуг
curl https://cita.kz/api/v1/public/7017017001/services

# Получить список мастеров
curl https://cita.kz/api/v1/public/7017017001/masters
```

### Через БД (если есть доступ)

```sql
SELECT
    'Businesses' as entity, COUNT(*) as count FROM businesses WHERE slug = '7017017001'
UNION ALL
SELECT 'Categories', COUNT(*) FROM categories WHERE business_id = (SELECT id FROM businesses WHERE slug = '7017017001')
UNION ALL
SELECT 'Services', COUNT(*) FROM services WHERE business_id = (SELECT id FROM businesses WHERE slug = '7017017001')
UNION ALL
SELECT 'Masters', COUNT(*) FROM masters WHERE business_id = (SELECT id FROM businesses WHERE slug = '7017017001');
```

**Ожидаемый результат:**
```
entity      | count
------------|------
Businesses  | 1
Categories  | 2
Services    | 8
Masters     | 3
```

---

## 🎯 Быстрый старт (Copy-Paste)

```bash
# 1. Логин SuperAdmin
TOKEN=$(curl -s -X POST https://cita.kz/api/v1/superadmin/login \
  -H "Content-Type: application/json" \
  -d '{"email":"YOUR_EMAIL","password":"YOUR_PASSWORD"}' \
  | jq -r '.token')

# 2. Запустить seed
curl -X POST https://cita.kz/api/v1/superadmin/seed-demo \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"business_slug": "7017017001"}' \
  | jq

# 3. Открыть в браузере
open https://cita.kz/my/7017017001
```

**Замените:**
- `YOUR_EMAIL` - ваш SuperAdmin email
- `YOUR_PASSWORD` - ваш SuperAdmin пароль

---

## 📝 Что дальше?

После успешного seeding:

1. ✅ Проверьте что все услуги отображаются
2. ✅ Проверьте что мастера привязаны к услугам
3. ✅ Проверьте расписание мастеров
4. ✅ Попробуйте создать тестовое бронирование
5. ✅ При необходимости отредактируйте:
   - Цены услуг
   - Названия
   - Расписание мастеров

---

## ⚡ Deployment checklist

Перед деплоем убедитесь что:
- [ ] Код залит в git: `git push origin main`
- [ ] CI/CD автоматически задеплоил на production
- [ ] Backend запустился без ошибок
- [ ] SuperAdmin credentials настроены в `.env`
- [ ] БД доступна

После деплоя:
- [ ] Запустить seed через API endpoint
- [ ] Проверить что данные появились
- [ ] Протестировать бронирование
