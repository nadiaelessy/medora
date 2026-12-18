@echo off
title Medora Server - do not close this window
set XAMPP=C:\xampp
set PHP=php
set DB_PORT=3307
where php >nul 2>nul || set PHP=%XAMPP%\php\php.exe

echo [1/3] Starting database (MariaDB)...
tasklist /FI "IMAGENAME eq mysqld.exe" | find /I "mysqld.exe" >nul
if errorlevel 1 start "" /min "%XAMPP%\mysql\bin\mysqld.exe" --defaults-file="%XAMPP%\mysql\bin\my.ini" --standalone
timeout /t 6 /nobreak >nul

echo [2/3] Opening browser...
start "" cmd /c "timeout /t 4 /nobreak >nul & start http://127.0.0.1:8000/app/index.html"

echo [3/3] Updating database and starting Medora server. Keep this window open. Close it to stop.
cd /d "%~dp0medora"
"%PHP%" artisan migrate --force
"%PHP%" artisan serve
pause
