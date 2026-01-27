@echo off
echo ==========================================
echo    GitHub Authentication Helper
echo ==========================================

echo.
echo Checking for GitHub CLI...
where gh >nul 2>nul
if %errorlevel% equ 0 (
    echo GitHub CLI found! Starting login...
    gh auth login
) else (
    echo GitHub CLI not found.
    echo.
    echo attempting to trigger credential manager via git push...
    git push origin main
)

echo.
echo If a window opened, please log in there.
echo.
pause
