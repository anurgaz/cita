# Настройка аналитики для production

## ✅ Google Analytics 4 (настроено)

### Property: cita.kz
- **Measurement ID**: `G-BLCSLLL7XS`
- **Stream ID**: 13612467601
- **URL**: https://cita.kz

### Отслеживаемые страницы:
- **Главная**: `/hey` (основной фокус! 🎯)
- Регистрация: `/register`
- Бронирование: `/{slug}`

### События отслеживаются автоматически:
1. `page_view` - просмотры страниц
2. `business_registered` - регистрация бизнеса (конверсия)
3. `booking_created` - создание бронирования (конверсия)
4. `cta_click` - клики по кнопкам CTA
5. `demo_clicked` - клики по демо ссылкам
6. `sign_up` - регистрации (e-commerce)
7. `purchase` - бронирования (e-commerce)

---

## ✅ Yandex Metrika (настроено)

### Счетчик: 106840940
- Webvisor: ✅
- Clickmap: ✅
- Auto-goals: ✅
- E-commerce: ✅

Все события дублируются в Yandex Metrika через `reachGoal`.

---

## 🚀 Добавление в GitHub Secrets (ОБЯЗАТЕЛЬНО!)

### 1. Открой настройки:
```
https://github.com/anurgaz/cita/settings/secrets/actions
```

### 2. Добавь ОБА секрета:

#### Secret #1: Google Analytics
- Name: `VITE_GA_MEASUREMENT_ID`
- Value: `G-BLCSLLL7XS`

#### Secret #2: Yandex Metrika
- Name: `VITE_YANDEX_METRIKA_ID`  
- Value: `106840940`

### 3. Триггерни деплой
После добавления секретов сделай пустой коммит:
```bash
git commit --allow-empty -m "chore: trigger deploy for analytics"
git push
```

---

## ✅ Проверка после деплоя

### 1. Открой https://cita.kz/hey

### 2. Открой консоль (F12)
Должно быть:
```
✅ Google Analytics initialized: G-BLCSLLL7XS
✅ Yandex Metrika initialized: 106840940
📊 Page View: /hey
```

### 3. Проверь Google Analytics
```
https://analytics.google.com/analytics/web/#/p427909181/realtime
```
- Перейди в "Realtime" → должны появиться визиты на /hey

### 4. Проверь Yandex Metrika
```
https://metrika.yandex.ru/dashboard?id=106840940
```
- Должны появиться визиты

---

## 📊 Ключевые метрики для отслеживания

### Конверсии (/hey → регистрация):
1. Визиты на `/hey`
2. Клики по "СОЗДАТЬ РАСПИСАНИЕ" (`cta_click`)
3. Переходы на `/register`
4. Завершенные регистрации (`business_registered`)

### Конверсия = регистрации / визиты на /hey

### Дополнительно:
- CTR демо ссылок (`demo_clicked` / page_views)
- Bounce rate на `/hey`
- Время на странице
- Scroll depth

---

## 🎯 Настройка целей

### Google Analytics 4:
1. Перейти: Admin → Events → Mark as conversion
2. Отметить как конверсии:
   - `business_registered` ⭐
   - `booking_created` ⭐
   - `purchase` (e-commerce)

### Yandex Metrika:
Автоматические цели уже включены ✅

---

## 🐛 Troubleshooting

### Если GA не работает:

1. ✅ Секрет `VITE_GA_MEASUREMENT_ID` добавлен в GitHub?
2. ✅ Деплой произошел ПОСЛЕ добавления секрета?
3. ✅ В консоли появляется "GA initialized"?
4. ✅ Realtime показывает визиты?

### Если YM не работает:

1. ✅ Секрет `VITE_YANDEX_METRIKA_ID` добавлен?
2. ✅ В консоли появляется "YM initialized: 106840940"?
3. ✅ Дашборд YM показывает визиты?

### Проверка переменных окружения:

Открой https://cita.kz/hey и в консоли выполни:
```javascript
console.log(window.GA_MEASUREMENT_ID);        // G-BLCSLLL7XS
console.log(window.YANDEX_METRIKA_ID);        // 106840940
```

Если показывает `%VITE_...%` - значит секреты не добавлены!

---

## 📈 Ожидаемые результаты

После настройки:
- ✅ Каждый визит на `/hey` логируется
- ✅ Клики по всем кнопкам отслеживаются
- ✅ Регистрации считаются как конверсии
- ✅ Webvisor записывает сессии пользователей
- ✅ Можно анализировать поведение и оптимизировать

**Цель**: Увеличить конверсию `/hey` → регистрация!
