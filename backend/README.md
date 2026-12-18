# Medora – Back-end (Laravel)

Server side of Medora, written to match Unit 3 (17 tables, class/sequence diagrams) and the Stage 3 plan of Unit 4.

## Setup (Windows + XAMPP, VS Code)
1. Start MySQL (XAMPP) and create the database:
   `CREATE DATABASE medora CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
2. In a terminal inside this folder: `powershell -ExecutionPolicy Bypass -File install.ps1`
   (creates the Laravel project in `medora/`, copies this code over it, sets `.env`).
3. `cd medora` then `php artisan migrate --seed` then `php artisan serve`.
4. Tests: `php artisan test` (uses in-memory SQLite).

Seed logins (password `Medora@2027`): `admin@medora.ps` (platform), and for each of `shifa.ps` / `aqsa.ps`: `admin@`, `store@`, `pharma@`, `nurse@` + domain.

## Layout
| Unit 3 element | File |
|---|---|
| 17 tables | `database/migrations/*_create_medora_tables.php` |
| Hospital isolation (NFR-S4) | `app/Models/Concerns/BelongsToHospital.php` (global scope) |
| RBAC + per-user exceptions | `AccessControlService`, `Middleware/RequirePermission` |
| FEFO | `FEFOService` |
| Movements, never negative stock | `StockService` (one transaction, guarded decrement) |
| Offline sync, idempotent | `SyncService` + unique `client_uuid` |
| Alerts | `AlertService` |
| Audit log | `AuditService` |
| Controllers (Auth, Platform, User, Department, Dashboard, Inventory, Dispense, Donation, Sharing, Report, Movement, Notification, Sync) | `app/Http/Controllers` |
| Endpoints | `routes/web.php` (JSON under `/api`) |

## Not done yet
- PDF/Excel report export (CSV and JSON now; add dompdf / maatwebsite-excel).
- Front-end (HTML/CSS/JS) and the browser-side offline queue that calls `POST /api/sync`.
- Not yet executed: this code was written without access to Laravel's packages, so it passed PHP syntax checks only. Run `php artisan test` first and fix whatever it reports.
