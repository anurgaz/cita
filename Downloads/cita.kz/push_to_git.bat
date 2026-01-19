@echo off
echo ==========================================
echo    Pushing to GitHub with Token
echo ==========================================

echo.
echo 1. Adding files...
git add .

echo.
echo 2. Committing changes...
git commit -m "feat: complete backend with multi-tenancy, whatsapp/telegram integration"

echo.
echo 3. Pushing to origin...
echo (Using provided Personal Access Token)
git push https://anurgaz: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@github.com/anurgaz/cita.git main

echo.
echo ==========================================
echo    Done!
echo ==========================================
pause
