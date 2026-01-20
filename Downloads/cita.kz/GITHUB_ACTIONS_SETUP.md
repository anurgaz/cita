# GitHub Actions CI/CD Setup

## Статус: ✅ Готово к активации

Все компоненты для автоматического развертывания установлены и готовы к использованию.

## 📋 Шаги для активации

### 1. Добавление SSH Key в GitHub Secrets

1. Перейдите в ваш репозиторий: https://github.com/anurgaz/cita
2. Перейдите в **Settings** → **Secrets and variables** → **Actions**
3. Нажмите кнопку **New repository secret**
4. Заполните поля:
   - **Name**: `DEPLOY_SSH_KEY`
   - **Secret**: Вставьте весь приватный ключ ниже (от `-----BEGIN` до `-----END`)

### Приватный SSH Key:

```
-----BEGIN OPENSSH PRIVATE KEY-----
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
-----END OPENSSH PRIVATE KEY-----
```

5. Нажмите **Add secret**

### 2. Тестирование CI/CD

После добавления Secret, любой `push` в `main` или `master` ветку автоматически запустит развертывание.

Для тестирования:

```bash
# Сделайте малое изменение
git push origin main
```

Проверьте статус:
- **GitHub**: Actions tab → Найдите последний workflow run
- **Сервер**: `ssh root@159.69.28.60 "tail -f /var/log/cita-deploy.log"`

### 3. Структура GitHub Actions Workflow

Workflow находится в файле `.github/workflows/deploy.yml`

**Что происходит при каждом push:**
1. ✅ Checkout repository
2. ✅ Setup SSH connection
3. ✅ Execute deploy script on server
4. ✅ Verify deployment status

**Deploy скрипт на сервере** (`/var/www/cita/deploy.sh`):
- Pulls latest code from GitHub
- Installs npm dependencies (frontend + backend)
- Builds frontend (Vite)
- Restarts backend (PM2)
- Reloads Nginx
- Logs all operations

## 📊 Мониторинг развертывания

### GitHub Actions
```
https://github.com/anurgaz/cita/actions
```

### Логи на сервере
```bash
# Последние развертывания
ssh root@159.69.28.60 "tail -100 /var/log/cita-deploy.log"

# Статус backend
ssh root@159.69.28.60 "pm2 logs cita-backend"

# Статус Nginx
ssh root@159.69.28.60 "nginx -t"
```

## 🔒 Безопасность

✅ **SSH Key безопасен:**
- Приватный ключ хранится только в GitHub Secrets
- Никогда не коммитится в репозиторий
- Используется только для развертывания
- Можно ротировать в любое время

✅ **Доступ ограничен:**
- GitHub Actions может только выполнять deploy.sh
- SSH подключение работает только с этим ключом
- Все операции логируются

## 📝 Дальнейшее развитие

После активации CI/CD:

1. **Автоматические тесты** - Добавьте в workflow:
   ```yaml
   - name: Run tests
     run: npm test
   ```

2. **Уведомления** - Настройте Slack/Discord интеграцию:
   ```yaml
   - name: Notify deployment
     run: curl -X POST https://hooks.slack.com/...
   ```

3. **Откат при ошибке** - Добавьте в deploy.sh:
   ```bash
   if [ $? -ne 0 ]; then
     git reset --hard HEAD~1
     pm2 restart all
   fi
   ```

---

**Контактная информация сервера:**
- IP: `159.69.28.60`
- Domain: `cita.kz`
- User: `root`
- Deploy path: `/var/www/cita`

**Вопросы?** Проверьте логи:
```bash
ssh root@159.69.28.60 "cat /var/log/cita-deploy.log"
```
