#!/usr/bin/env bash
# Usage:  ./install.sh   (inside the folder that contains this file; needs PHP 8.2+, Composer, MySQL)
set -e
APP=medora
composer create-project laravel/laravel "$APP"
cp -r app database routes tests "$APP"/
rm -f "$APP"/database/migrations/0001_01_01_000000_create_users_table.php
cd "$APP"
sed -i 's/^DB_CONNECTION=.*/DB_CONNECTION=mysql/; s/^# *DB_HOST=.*/DB_HOST=127.0.0.1/; s/^# *DB_PORT=.*/DB_PORT=3306/; s/^# *DB_DATABASE=.*/DB_DATABASE=medora/; s/^# *DB_USERNAME=.*/DB_USERNAME=root/; s/^# *DB_PASSWORD=.*/DB_PASSWORD=/; s/^SESSION_DRIVER=.*/SESSION_DRIVER=file/' .env
echo "Create the MySQL database first:  CREATE DATABASE medora CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
echo "Then run:  cd $APP && php artisan migrate --seed && php artisan serve"
