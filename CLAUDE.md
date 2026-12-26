# Godown: setup and working notes

Multi-company inventory, billing and GST software. `backend/` is a Laravel 12 JSON API, `frontend/` is a Next.js 15 PWA, the database is PostgreSQL.

- `README.md`: deployment, reseller operations, known gaps and untested areas.
- `docs/ARCHITECTURE.md`: code layout and the rules that keep stock and money correct.

The browser talks only to Next.js (port 3100). Next.js proxies `/api/*` and `/sanctum/*` to Laravel (port 8100).

## 1. Required software

| Tool | Version | Notes |
|---|---|---|
| PHP | 8.2 or newer | extensions: `pdo_pgsql`, `pgsql`, `mbstring`, `openssl`, `curl`, `fileinfo`, `zip`; `intl`, `sodium` recommended |
| Composer | 2.x | |
| Node.js + npm | Node 20 or newer | |
| PostgreSQL | 17 or newer | server plus `psql`, `createdb` |
| Python | 3.x | optional, only for the load test |
| Docker | with compose | optional, only for production deployment |

Check PHP extensions with `php -m`. On Windows with XAMPP, `pdo_pgsql` and `pgsql` are off by default: remove the `;` before `extension=pdo_pgsql` and `extension=pgsql` in `php.ini` (find it with `php --ini`). On Windows, the PostgreSQL tools are usually in `C:\Program Files\PostgreSQL\<version>\bin`; add it to `PATH`.

No Redis, queue worker, cron job or mail server is needed to run locally. Sessions and cache are stored in PostgreSQL.

## 2. First-time setup

All commands start from the project root.

### 2.1 Databases
`inventory` is the app database, `inventory_test` is used by the tests (they wipe it).

```bash
createdb -h 127.0.0.1 -U postgres inventory
createdb -h 127.0.0.1 -U postgres inventory_test
```

### 2.2 Backend

```bash
cd backend
composer install
```

Create `backend/.env` with this content for local development (`.env.example` is the production template, so do not copy it for local use: its secure-cookie settings break login over plain http).

```ini
APP_NAME=Godown
APP_ENV=local
APP_KEY=
APP_DEBUG=true
APP_URL=http://localhost:8100
APP_TIMEZONE=Asia/Kolkata

DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=inventory
DB_USERNAME=postgres
DB_PASSWORD=your_postgres_password

SESSION_DRIVER=database
CACHE_STORE=database
QUEUE_CONNECTION=database
MAIL_MAILER=log

SANCTUM_STATEFUL_DOMAINS=localhost:3100,127.0.0.1:3100
FRONTEND_URL=http://localhost:3100
ALLOW_SIGNUP=true
# any long random string
COLLECTIONS_WEBHOOK_SECRET=local-dev-secret-change-me
```

Then:

```bash
php artisan key:generate
php artisan migrate --seed
```

### 2.3 Frontend

```bash
cd frontend
npm ci
```

The frontend needs no env file. To point it at an API somewhere other than `http://127.0.0.1:8100`, set `API_URL` before `npm run build` or `npm run dev`.

## 3. Run

Start PostgreSQL, then use two terminals.

```bash
# terminal 1
cd backend
php artisan serve --port=8100
```

```bash
# terminal 2
cd frontend
npm run dev                      # development, hot reload
npm run build && npm start       # production build (needed for PWA install and offline screens)
```

In Windows PowerShell 5, use `npm run build; npm start`.

Open http://localhost:3100.

Demo logins, password `Demo@1234`: `owner@demo.test`, `manager@demo.test`, `sales@demo.test`, `warehouse@demo.test`. These exist only after `--seed`. Never seed a production database.

Reset the demo data: `php artisan migrate:fresh --seed` in `backend/` (deletes everything in the database).

## 4. Checks before saying a change is done

| Where | Command |
|---|---|
| `backend/` | `php artisan test` |
| `backend/` | `vendor/bin/phpstan analyse` |
| `backend/` | `vendor/bin/pint` (code style) |
| `frontend/` | `npm run typecheck` |
| `frontend/` | `npm run lint` |
| root | `python deploy/loadtest.py http://127.0.0.1:8100` (creates a throwaway company; test systems only) |

Known: `phpstan` reports one existing finding, an `env()` call in `backend/bootstrap/app.php`.

## 5. Rules when changing code

- Every tenant table has `company_id`, filtered by a global scope. Another company's ids must return 404 or 422.
- Stock changes only through `StockLedgerService`, inside one transaction.
- Totals are computed on the server; never trust client values.
- Posted documents are never edited: cancel and re-issue.
- Purchase cost, average cost and profit must stay hidden from roles without the `costs.view` permission (sales, warehouse), in both API responses and screens. `tests/Feature/CostVisibilityTest.php` covers this.

## 6. Production

See "Deploy" in `README.md`. The settings go in `deploy/.env.production` (start from `backend/.env.example`), TLS certificates in `deploy/certs/`. The Docker and nginx files have not been run yet.

## 7. Common problems

| Symptom | Fix |
|---|---|
| `could not find driver` | enable `pdo_pgsql` in `php.ini` |
| Login fails with 419 or 401 | open the site on `localhost:3100` or `127.0.0.1:3100`, check `SANCTUM_STATEFUL_DOMAINS`, then `php artisan config:clear` |
| Screens show errors, `/api` calls return 500 | API not running on 8100, or database not reachable; see `backend/storage/logs/` |
| `No application encryption key` | `php artisan key:generate` |
| Port already in use | stop the other process; 3100 is set in `frontend/package.json` |
