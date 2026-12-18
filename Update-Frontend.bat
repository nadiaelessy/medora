@echo off
rem After changing the React code in frontend\ : rebuild and publish it into the running Laravel project.
cd /d "%~dp0frontend"
if not exist node_modules call npm install
call npm run build || exit /b 1
xcopy /E /I /Y dist "%~dp0medora\public\app" >nul
echo Front end updated. Refresh the browser.
pause
