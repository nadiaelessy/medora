@echo off
title Medora Setup
cd /d "%~dp0"
if not exist C:\xampp\mysql\bin\mysqld.exe (echo XAMPP not found in C:\xampp & pause & exit /b 1)
tasklist /FI "IMAGENAME eq mysqld.exe" | find /I "mysqld.exe" >nul
if errorlevel 1 start "" /min C:\xampp\mysql\bin\mysqld.exe --defaults-file=C:\xampp\mysql\bin\my.ini --standalone
timeout /t 8 /nobreak >nul
powershell -ExecutionPolicy Bypass -File "%~dp0setup.ps1" -DbPort 3307 > "%~dp0setup-log.txt" 2>&1
type "%~dp0setup-log.txt"
pause
