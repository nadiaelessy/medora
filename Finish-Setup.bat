@echo off
title Medora - finish setup
cd /d "%~dp0"
tasklist /FI "IMAGENAME eq mysqld.exe" | find /I "mysqld.exe" >nul
if errorlevel 1 start "" /min C:\xampp\mysql\bin\mysqld.exe --defaults-file=C:\xampp\mysql\bin\my.ini --standalone
timeout /t 8 /nobreak >nul
C:\xampp\mysql\bin\mysql.exe -h 127.0.0.1 -P 3307 -u root -e "CREATE DATABASE IF NOT EXISTS medora CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
cd /d "%~dp0medora"
powershell -NoProfile -Command "(Get-Content .env) -replace '^DB_PORT=.*','DB_PORT=3307' | Set-Content .env"
php artisan config:clear
php artisan migrate --seed --force
echo.
echo Finished. Now double-click Start-Medora.bat
pause
