@echo off
echo ==========================================
echo    Pushing to GitHub (cita.kz)
echo ==========================================

echo.
echo 1. Adding files...
git add .

echo.
echo 2. Committing changes...
git commit -m "feat: complete backend with multi-tenancy, whatsapp/telegram integration"

echo.
echo 3. Pushing to origin...
git push origin main

echo.
echo ==========================================
echo    Done!
echo ==========================================
pause
