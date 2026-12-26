# Godown: inventory, billing and GST software (PWA, multi-company)

`backend/` Laravel 12 API · `frontend/` Next.js 15 PWA · PostgreSQL. Design notes: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

**Setting up on a new machine: follow [CLAUDE.md](CLAUDE.md).**

## Run on the original build machine
The `.dev/` folder below is not part of shared copies.

A private PostgreSQL cluster (port 5461) and PHP settings live in `.dev/`. Run each in PowerShell from `D:\cl-Inv`:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D D:\cl-Inv\.dev\pg -o "-p 5461 -h 127.0.0.1" -l D:\cl-Inv\.dev\pg.log start
```
```powershell
.\.dev\api.cmd
```
```powershell
cd frontend; npm run build; npm start
```
Open http://localhost:3100. Demo login: `owner@demo.test` / `Demo@1234` (also manager@, sales@, warehouse@).
Reset demo data: `$env:PHPRC="D:\cl-Inv\.dev"; php backend\artisan migrate:fresh --seed`.

## Test
- API and business rules: `php artisan test` in `backend/` (uses the `inventory_test` database).
- Types: `npm run typecheck` in `frontend/`.
- Static analysis: `vendor/bin/phpstan analyse` in `backend/`, `npm run lint` in `frontend/`.
- Security scan: `semgrep scan --config p/owasp-top-ten --config p/php --config p/react --config p/secrets` from the project root (`pip install semgrep`).
- Concurrency/load: `python deploy/loadtest.py http://127.0.0.1:8100 ...` (creates a throwaway company; use on test systems only).

## Deploy
1. Copy `backend/.env.example` to `deploy/.env.production`; set `APP_KEY` (`php artisan key:generate --show`), database, domain and `COLLECTIONS_WEBHOOK_SECRET`.
2. Put `fullchain.pem` and `privkey.pem` in `deploy/certs/`.
3. `DOMAIN=shop.example.com DB_USERNAME=... DB_PASSWORD=... docker compose -f deploy/docker-compose.yml up -d --build`

nginx balances two web and two API containers; add more `api`/`web` services and upstream lines to scale. Nightly database dumps go to `deploy/backups/`: copy them off the server.

## Install on a phone
Open the HTTPS site in Chrome on Android, then **Install the app** (or menu ⋮ → Add to Home screen). Chrome builds the installable app itself; no APK file to ship.

## Running it as a reseller
- One deployment serves many client companies; data is isolated by `company_id`.
- `php artisan company:plan <id> starter|growth|pro` sets limits (`config/plans.php`).
- `ALLOW_SIGNUP=false` closes public registration.
- `php artisan user:password <email>` recovers a locked-out owner.
- Product name and colours: `frontend/src/app/layout.tsx`, `public/manifest.webmanifest`, `globals.css`.

## Not included (decide before selling)
- No card/subscription billing for your clients; plans are set by you.
- UPI is a QR/deep link; automatic matching needs a bank CSV or a gateway calling the signed webhook. No gateway is integrated.
- GST screens are summaries: no GSTN filing, e-invoice (IRN) or e-way bill.
- Alerts show inside the app only (no email, SMS or push), and there is no emailed password reset.
- Writing needs a connection; offline mode shows cached screens only.
- Single currency (INR), English only.

## Not yet verified
Docker/nginx files (no Docker on the build machine; `DOMAIN` must be set to your host name), install on a physical phone, camera scanning on a device, and Tally XML import into a real Tally.
