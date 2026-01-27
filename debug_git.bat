@echo off
echo ==========================================
echo    Cita.kz Git Debugger
echo ==========================================
echo Gathering info...

echo GIT DEBUG REPORT > git_debug_log.txt
echo Date: %DATE% %TIME% >> git_debug_log.txt
echo. >> git_debug_log.txt

echo [1] REMOTE URL: >> git_debug_log.txt
git remote -v >> git_debug_log.txt 2>&1
echo. >> git_debug_log.txt

echo [2] CURRENT BRANCH: >> git_debug_log.txt
git branch -vv >> git_debug_log.txt 2>&1
echo. >> git_debug_log.txt

echo [3] STATUS: >> git_debug_log.txt
git status >> git_debug_log.txt 2>&1
echo. >> git_debug_log.txt

echo [4] LAST COMMIT: >> git_debug_log.txt
git log -1 --stat >> git_debug_log.txt 2>&1
echo. >> git_debug_log.txt

echo [5] PUSH ATTEMPT: >> git_debug_log.txt
git push origin main >> git_debug_log.txt 2>&1
echo. >> git_debug_log.txt

echo.
echo ==========================================
echo    Diagnostics Complete!
echo ==========================================
echo.
echo The results have been saved to: git_debug_log.txt
echo.
echo Here is the content of the log:
echo ------------------------------------------
type git_debug_log.txt
echo ------------------------------------------
echo.
echo Please copy the text above and send it to me.
echo.
pause
