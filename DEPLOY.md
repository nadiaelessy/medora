# نشر Medora على الإنترنت (VPS / استضافة PHP)

المتطلبات: PHP 8.2+، MariaDB، Composer، دومين، شهادة HTTPS.

1. ارفعي المشروع (مجلد medora) على السيرفر (git clone أو رفع ملفات).
2. `composer install --no-dev --optimize-autoloader`
3. انسخي `.env.production.example` إلى `.env` وعبّي بيانات قاعدة البيانات واكتبي APP_URL.
4. `php artisan key:generate`
5. أنشئي قاعدة بيانات ومستخدماً لها في MariaDB.
6. `php artisan migrate --force`
7. للبيانات التجريبية فقط (ليس للتشغيل الحقيقي): `php artisan db:seed`
8. غيّري كلمات المرور التجريبية فوراً (Medora@2027) لكل الحسابات.
9. اجعلي جذر الموقع (document root) هو `medora/public`، وأعطي صلاحية كتابة لـ `storage` و`bootstrap/cache`.
10. فعّلي HTTPS (Let's Encrypt) وتأكدي أن APP_DEBUG=false.
11. افتحي: https://your-domain.example/app/index.html

ملاحظات: الواجهة تعمل بدون تثبيت (PWA) والـ service worker يحتاج HTTPS.
لا ترفعي ملف .env على GitHub أبداً.
