# Windows / XAMPP: run in PowerShell from this folder. Needs PHP 8.2+, Composer, MySQL running.
composer create-project laravel/laravel medora
Copy-Item app,database,routes,tests -Destination medora -Recurse -Force
Remove-Item medora\database\migrations\0001_01_01_000000_create_users_table.php -ErrorAction SilentlyContinue
(Get-Content medora\.env) -replace '^DB_CONNECTION=.*','DB_CONNECTION=mysql' -replace '^# ?DB_HOST=.*','DB_HOST=127.0.0.1' -replace '^# ?DB_PORT=.*','DB_PORT=3306' -replace '^# ?DB_DATABASE=.*','DB_DATABASE=medora' -replace '^# ?DB_USERNAME=.*','DB_USERNAME=root' -replace '^# ?DB_PASSWORD=.*','DB_PASSWORD=' -replace '^SESSION_DRIVER=.*','SESSION_DRIVER=file' | Set-Content medora\.env
Write-Host "Create DB:  CREATE DATABASE medora CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
Write-Host "Then:  cd medora ; php artisan migrate --seed ; php artisan serve"
