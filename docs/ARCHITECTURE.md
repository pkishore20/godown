# Godown: inventory SaaS (white-label)

`backend/` Laravel 12 JSON API · `frontend/` Next.js PWA · PostgreSQL 18.
The browser only talks to Next.js; `/api/*` is proxied to Laravel (same origin, httpOnly session cookie + CSRF).

## Layout (backend)
    app/Console/Commands       artisan commands (…Command)
    app/Enums                  DocType, Role/permission
    app/Exceptions             …Exception
    app/Http/Controllers/Api/V1/{Domain}   thin controllers
    app/Http/Middleware        tenant context, permission, security headers
    app/Http/Requests/{Domain} validation. Store… creates, Update… changes, Save… does both
    app/Http/Resources         response shapes that need more than the model itself
    app/Models                 one per table, singular
    app/Policies               who may view or change documents, parties and payments
    app/Services/{Domain}      business rules (…Service)
    app/Support                Tenant, the company a request acts for
    app/Traits                 BelongsToCompany, HidesCosts
    routes/api.php

Jobs, Events, Listeners, Mail, Notifications, Observers, Repositories and Rules are not there because nothing needs them yet. Add the folder with its first class.

## Layout (frontend)
    src/app                    routes only: each page.tsx points at a screen
    src/features/{name}
        components/            screens (…Screen) and their parts
        hooks/                 reading data
        api.ts                 addresses and writes
        types.ts               shapes the API returns
    src/shared
        components/            Table, Form, Modal and others used by several features
        hooks/  lib/  constants/  types/

`shared` never imports from `features`. A new screen: component in its feature, a page.tsx in `app`, a line in `shared/constants/navigation.ts`.

## Rules that keep it correct
1. Every tenant table has `company_id`; a global scope filters reads and fills writes. Cross-tenant ids are 404/422.
2. Stock changes only through `StockLedgerService`: append to `stock_movements`, update `stock_balances` under row lock, in one transaction.
3. Money is `numeric(14,2)`, quantity `numeric(14,3)`; totals are computed on the server, never trusted from the client.
4. All sales/purchase papers are one `documents` table + lines; per-type behaviour lives in `DocType`.
5. Posted documents are never edited: cancel (reverses stock) and re-issue. Every write is in the activity log.
6. API is stateless apart from the DB-backed session/cache/queue, so it scales horizontally.

## Phases
1. Foundation: tenancy, auth, roles, numbering, audit.
2. Items, warehouses, stock ledger, transfers, counts, batches, price lists, kits, labels.
3. Sales and purchase documents, payments, returns.
4. Accounts, GST, valuation, Tally export, reports, advisor/trust/close-day, settings, import, payment links.
5. Next.js PWA: all screens, print documents, phone screens, landing page.
6. Tests, security review, load balancing config, browser verification.
