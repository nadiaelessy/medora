# Medora — Hospital Resource & Inventory Management

**نظام ويب لإدارة موارد ومخزون المستشفيات في غزة — مشروع تخرج، جامعة الأزهر بغزة.**

Medora helps hospitals track medicines and medical supplies by batch and expiry date, dispense them safely, and keep working when the internet connection drops.

![Medora dashboard](docs/dashboard.jpg)

## Features

- **Multi-hospital platform:** each hospital sees only its own data. The platform admin creates, edits and suspends hospitals and manages their subscriptions.
- **Role-based access:** hospital admin, store keeper, pharmacist and nurse. Each role sees only the functions it is allowed to use.
- **Safe dispensing:** FEFO (first expiry, first out), and stock can never go negative.
- **Works offline:** operations are saved in the browser and synced when the connection returns. Sync is idempotent and flags conflicts.
- **Donations and exchange:** confirm donations into stock batches, and send exchange requests between hospitals with notifications.
- **Daily work:** receive supplies, barcode lookup, emergency list, and CSV import that skips duplicates.
- **Reports:** expiry, low stock and donations, exported to CSV, Excel (XLSX) or a printable page. Movement log and an audit log for administrators.
- **Security:** account lockout after repeated failed logins, and the session ends when a hospital's subscription ends.

## Tech stack

Laravel 12 (PHP 8.2) · MariaDB · React 19 + Vite · Service Worker (PWA)

## Project structure

| Folder | Contents |
|---|---|
| `medora/` | Laravel application: API, database, tests |
| `frontend/` | React source code |
| `backend/` | Back-end source that `setup.ps1` copies into `medora/` |
| `app-build/` | Built front end, copied to `medora/public/app` |
| `DEPLOY.md` | Notes for deploying to a server |

## Run locally (Windows + XAMPP)

**First time only**

1. Start XAMPP and start MySQL/MariaDB.
2. Open PowerShell in this folder and run:
   `powershell -ExecutionPolicy Bypass -File setup.ps1`
   (If your database uses port 3307: `... -File setup.ps1 -DbPort 3307`.)
   This creates the Laravel project, copies the back-end code and the built front end, and creates the tables with demo data. It needs internet because Composer downloads Laravel. Node is not needed.

**Every time**

Double-click `Start-Medora.bat`. It opens http://127.0.0.1:8000/app/index.html

Demo accounts (password `Medora@2027`): `admin@shifa.ps` (hospital admin), the hospital's `store@`, `pharma@` and `nurse@` accounts, and the platform admin `admin@medora.ps`. These are demo data only; change every password before any real use.

**Working on the front end**

The code is in `frontend/src`. For quick testing: `npm install`, then `npm run dev` (http://localhost:5173, which forwards `/api` to port 8000). To update the local site, run `Update-Frontend.bat`.

## Tests

27 feature tests (132 assertions), covering login and lockout, roles, hospital data isolation, FEFO, offline sync, donations, exchange, reports and subscriptions.

Run `Run-Tests.bat`, or `cd medora` then `php artisan test`.

## Team

Graduation Project I (ITCS4330) — Al-Azhar University – Gaza, Faculty of Engineering and Information Technology.
Supervisor: Dr. Abdelbasset Al-Masri.

| Member | Role |
|---|---|
| Nadia Moien Elessy | Team lead, back-end |
| Ahmad Nafiz Alnajjar | Back-end |
| Mohammed Mahmoud Lubbad | Front-end |
| Amal Khalil Abo Zarifa | Front-end |
| Mohammed Ramzy Alnajjar | UX/UI design (Figma) |
