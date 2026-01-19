@echo off
echo ==========================================
echo    Cita.kz Setup Script (Windows)
echo ==========================================

echo.
echo 1. Installing Frontend Dependencies...
call npm install
call npm install react-router-dom

echo.
echo 2. Installing Backend Dependencies...
cd backend
call npm install
call npm install twilio

echo.
echo 3. Resetting Database (Force)...
echo    This requires Docker container 'cita-postgres' to be running.
echo    If it fails, make sure Docker is running.
call npx prisma migrate reset --force

echo.
echo ==========================================
echo    Setup Complete!
echo ==========================================
echo.
echo To start the application:
echo 1. Backend: Open a new terminal in /backend and run 'npm run dev'
echo 2. Frontend: Open a new terminal in root and run 'npm run dev'
echo.
pause
