# Godown: inventory SaaS (white-label)

`backend/` Laravel 12 JSON API · `frontend/` Next.js PWA · PostgreSQL 18.
The browser only talks to Next.js; `/api/*` is proxied to Laravel (same origin, httpOnly session cookie + CSRF).

## Layout (backend)
    app/Enums                  DocType, Role/permission, movement reason
    app/Http/Controllers/Api/V1/{Domain}   thin controllers
    app/Http/Requests          validation
    app/Http/Middleware        tenant context, permission, security headers
    app/Models (+ Concerns/BelongsToCompany)
    app/Services/{Stock,Documents,Payments,Accounts,Advisor,Imports}   business rules
    routes/api.php

## Rules that keep it correct
1. Every tenant table has `company_id`; a global scope filters reads and fills writes. Cross-tenant ids are 404/422.
2. Stock changes only through `StockLedger`: append to `stock_movements`, update `stock_balances` under row lock, in one transaction.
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
