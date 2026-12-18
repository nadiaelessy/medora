@echo off
title Medora tests
set XAMPP=C:\xampp
set PHP=php
where php >nul 2>nul || set PHP=%XAMPP%\php\php.exe
cd /d "%~dp0medora"
"%PHP%" artisan migrate --force > "%~dp0test-log.txt" 2>&1
"%PHP%" artisan test >> "%~dp0test-log.txt" 2>&1
type "%~dp0test-log.txt"
echo.
echo Done. Results saved in test-log.txt
pause
