# Medora – الواجهة الأمامية (React)

نفس الواجهة القديمة (`pm3`) لكن مكتوبة بـ React 19 + Vite. نفس الـ API ونفس الـ Laravel، بدون تغيير بالباك إند.

## تشغيل للتطوير
1. شغّلي الباك إند: `php artisan serve` (على 127.0.0.1:8000) وقاعدة MariaDB.
2. داخل هذا المجلد: `npm install` ثم `npm run dev` وافتحي http://localhost:5173
   (Vite يحوّل `/api` تلقائياً إلى :8000).

## بناء للنشر
`npm run build` ثم انسخي محتوى `dist/` إلى `public/app/` في Laravel.

## هيكل الكود
- `src/lib/` : api (CSRF + كاش مشفّر دون اتصال)، store، vault (AES-GCM)، sync (طابور العمليات)
- `src/components/` : ui، Layout (القائمة حسب الصلاحيات)، Dialogs (الطوارئ، التعارضات)، Scan (الباركود)
- `src/pages/` : شاشة لكل وحدة (Login, Dashboard, Inventory, Dispense, Donations, Exchange, Movements, Reports, Users, Departments, Audit, Platform, Notifications)
- `test/` : API تجريبي (`node test/mock.mjs` بعد `npm run build`) + اختبار متصفح (Playwright)

النسخة القديمة (JavaScript عادي) باقية في `pm3/` كنسخة احتياطية.
