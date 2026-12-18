# Medora – one-time setup (Windows + XAMPP). Run from this folder:
#   powershell -ExecutionPolicy Bypass -File setup.ps1
# Needs: PHP 8.2+, Composer, and MariaDB running (XAMPP). Node is NOT needed (the React app is pre-built in app-build/).
param([int]$DbPort = 3307, [string]$DbName = 'medora', [string]$DbUser = 'root', [string]$DbPass = '')
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
Set-Location $root

if (-not (Test-Path "$root\medora")) {
  Write-Host '[1/6] Creating the Laravel project (takes a few minutes, needs internet)...'
  composer create-project laravel/laravel medora
} else { Write-Host '[1/6] Laravel project already exists, reusing it.' }

Write-Host '[2/6] Copying Medora back-end code...'
foreach ($d in 'app','database','routes','tests') { Copy-Item "$root\backend\$d" -Destination "$root\medora" -Recurse -Force }
Remove-Item "$root\medora\database\migrations\0001_01_01_000000_create_users_table.php" -ErrorAction SilentlyContinue

Write-Host '[3/6] Copying the React front end into public/app ...'
New-Item -ItemType Directory -Force "$root\medora\public\app" | Out-Null
Copy-Item "$root\app-build\*" -Destination "$root\medora\public\app" -Recurse -Force

Write-Host '[4/6] Writing .env ...'
$env = "$root\medora\.env"
$c = Get-Content $env
$c = $c -replace '^DB_CONNECTION=.*','DB_CONNECTION=mysql' `
        -replace '^#? ?DB_HOST=.*','DB_HOST=127.0.0.1' `
        -replace '^#? ?DB_PORT=.*',"DB_PORT=$DbPort" `
        -replace '^#? ?DB_DATABASE=.*',"DB_DATABASE=$DbName" `
        -replace '^#? ?DB_USERNAME=.*',"DB_USERNAME=$DbUser" `
        -replace '^#? ?DB_PASSWORD=.*',"DB_PASSWORD=$DbPass" `
        -replace '^SESSION_DRIVER=.*','SESSION_DRIVER=file'
$c | Set-Content $env

Write-Host "[5/6] Creating database '$DbName' ..."
$mysql = 'C:\xampp\mysql\bin\mysql.exe'
if (Test-Path $mysql) {
  & $mysql -h 127.0.0.1 -P $DbPort -u $DbUser -e "CREATE DATABASE IF NOT EXISTS $DbName CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
} else { Write-Host "  mysql.exe not found at $mysql - create the database '$DbName' yourself (phpMyAdmin), then press Enter."; Read-Host }

Write-Host '[6/6] Creating tables and demo data...'
Set-Location "$root\medora"
php artisan migrate --seed --force
Write-Host ''
Write-Host 'Done. Start the site with Start-Medora.bat (double-click).'
Write-Host 'Demo login: admin@shifa.ps  /  Medora@2027   (platform admin: admin@medora.ps)'
