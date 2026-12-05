# Pre-Production QA & Security Audit: OwnV!be Poster Dashboard

Date: 2026-12-03
Stack: Django 5.2 / DRF / simplejwt / MariaDB 10.6 backend; React 19 + Vite 8 frontend.
Method: live API tests against a separate scratch database (`rang_poster_qa_audit`), code review, build/lint, Django checks. No project files were modified. `rang_poster_db` was never touched.

**Verdict: NOT ready for production.** 3 Critical, 10 High, 19 Medium, 16 Low.

## 1. Summary

| Metric | Result |
|---|---|
| Modules inspected | 8 backend apps (accounts, core, inventory, sales, expenses, delivery, dashboard, reports), about 50 endpoint/method combinations, settings, migrations; frontend: 9 pages, about 25 components, API client, state, build config |
| Test cases executed | 200 (14 existing Django tests, 154 API checks, 31 follow-up API checks, 1 connection-leak measurement) |
| Passed / Failed | 145 / 55 (plus 5 informational; 13 first-run checks excluded because of harness errors, re-run in follow-up) |
| Other checks | `manage.py check` clean; `makemigrations --check` no drift; `check --deploy` 5 warnings; `npm run build` passes (one 1.07 MB chunk); `npm run lint` 0 errors, 54 warnings |
| Issues found | Critical 3, High 10, Medium 19, Low 16 |

Existing tests (14/14 pass) cover only sales, delivery and inventory. accounts, core, expenses, dashboard and reports have none.

Evidence labels: **[Confirmed]** = reproduced live. **[Code review]** = found by reading code/build, not run in a browser. **[Risk]** = potential, not verified.

---

## 2. Critical

### C-1. Anyone can sign up as an owner [Confirmed]
- File: `poster-backend/accounts/views.py:36-54` (`SignupView`, `AllowAny`, `save(role='owner')`); frontend `src/components/auth/Signup.jsx`, `src/lib/api.js:98`.
- Repro: `POST /api/auth/signup/` with any username/password returns 201 with `role=owner`.
- Impact: that token can export all data (181 KB incl. customer names, phones, addresses), change settings, and pass the permission check on `/backup/import/` and `/demo/reset/` (both wipe data).
- Fix: remove the endpoint and the `/signup` route, or allow only when no user exists. Create staff only via owner-only `/auth/register/`.

### C-2. Placeholder SECRET_KEY; forged tokens accepted [Confirmed]
- File: `.env` (still the `.env.example` value); `config/settings.py:14` (insecure fallback).
- Repro: signed a JWT for `user_id=1` with the placeholder key; `GET /auth/me/` returned 200 as `aarav`.
- Impact: full account takeover if deployed with this `.env`.
- Fix: random 50+ char key; fail startup if missing when `DEBUG=False`.

### C-3. `DEBUG=True` and `DEMO_MODE=True` by default [Confirmed]
- Files: `config/settings.py:15`, `config/settings.py:160`, `.env`, `core/demo_seed.py:159-176`.
- Seen: debug 404 page lists all URLs; demo reset is enabled, wipes data and creates superuser `aarav` / `Owner@123` if no owner exists; reset button visible in production Settings.
- Fix: default both to False; show the reset button only in demo builds.

---

## 3. High

| ID | Issue | File | Evidence / Repro | Fix |
|---|---|---|---|---|
| H-1 | DB connection leak exhausts MariaDB for all databases [Confirmed] | `config/settings.py:85` (`CONN_MAX_AGE=60`) + thread-per-request `runserver` | 41 requests left 42 connections, still open after 65 s; about 150 requests hit error 1040 | gunicorn sync workers, or `CONN_MAX_AGE=0` + `CONN_HEALTH_CHECKS`; never use `runserver` in production |
| H-2 | Unbounded dashboard date range [Confirmed] | `dashboard/services.py:15-33, 91-101` | `?from=1000-01-01&to=9999-12-30` took 12.5 s and returned 218 MB; `from=0001-01-01` gives 500; `from>to` gives negative days | validate dates, require from<=to, cap range (e.g. 2 years) |
| H-3 | Restore breaks counters and loses history [Confirmed] | `core/backup.py:232-235` | After restore, creating an expense returns 500 (`Duplicate entry 'E-1041'`); stock-movement ledger emptied; order-history timestamps reset to restore time | set counters from max existing number; restore movements/history |
| H-4 | Order/sale cancellation out of sync [Confirmed] | `delivery/services.py:89-105` | Fulfil then cancel an order: sale stays completed, revenue counted, stock not restored. Cancel linked sale: order stays delivered | block or cascade in both directions |
| H-5 | Negative expenses accepted [Confirmed] | `expenses/serializers.py:18` | `amount=-5000` returns 201 on create and 200 on update; profit overstated | `min_value=0.01` plus DB check constraint |
| H-6 | Staff over-privileged [Confirmed; confirm intended role model] | `inventory/views.py` (DesignViewSet), `expenses/views.py`, `sales` serializers | Staff can change prices, create designs, hard-delete expenses, rename expense categories, back-date sales (2019) or future-date (2099) | use `IsOwnerOrReadOnly`; owner-only expense delete; ignore/restrict client `date` |
| H-7 | Tokens in localStorage, no CSP [Code review] | `src/lib/api.js:36-51`, `src/context/AppContext.jsx:65-73` | any XSS steals a 14-day refresh token | httpOnly cookie for refresh, access token in memory, add CSP |
| H-8 | Frontend loads whole DB via owner-only `/backup/export/` on load and after every mutation [Code review] | `src/context/AppContext.jsx:41, 94` | staff get an error screen; slows as data grows | use normal filtered list endpoints |
| H-9 | Settings saves + reloads on every keystroke [Code review] | `src/pages/Settings.jsx:28, 139-142, 267-271` | dropped characters; 4 requests per keystroke triggers 429; clearing "Default price" saves 0 | local draft, save on blur/button |
| H-10 | Destructive actions poorly confirmed [Code review] | `src/pages/Settings.jsx:106-120, 281-292` | restore backup has no confirmation; reset has two-click confirm and is visible in production | typed confirmation; hide reset outside demo |

---

## 4. Backend / API (Medium and Low)

| ID | Sev | Issue | File | Repro |
|---|---|---|---|---|
| M-1 | Med | 11 endpoints return 500 on bad query params | `sales/filters.py:7`, `sales/views.py:36`, `expenses/views.py:18`, `delivery/views.py:21`, `reports/services.py:15,61`, `reports/views.py:86`, dashboard | `/sales/?limit=abc`, `?from=2026-13-45`, `/reports/daily/?date=2026-02-30`, `/reports/monthly/?month=2026-13` |
| M-2 | Med | Changing design category returns 500 | `inventory/serializers.py:68-136` | `PATCH /designs/D029/ {"category":"Anime"}` |
| M-3 | Med | Duplicate discount-rule `min_qty` returns 500 (create and PATCH) | `core/serializers.py:22` | POST/PATCH with existing `min_qty` |
| M-4 | Med | Concurrent batch creation collides | `inventory/views.py:112, 183` (`batches.count()+1`) | 6 parallel posts: 3x 201, 3x 500 |
| M-5 | Med | Daily report gross profit differs from dashboard | `reports/services.py:35` | same day: 6509.63 vs 6239.63 |
| M-6 | Med | Order `payment_amount` not validated | `delivery/serializers.py:103` | Rs 1 accepted for Rs 80 order |
| M-7 | Med | Delivered/cancelled orders still editable | `delivery/views.py:94-102` | set payment to unpaid after delivery returns 200 |
| M-8 | Med | Password change does not revoke other sessions | `accounts/views.py:104-109` | old refresh token still works |
| M-9 | Med | No password-reset flow | accounts | `/auth/password-reset/` returns 404 |
| M-10 | Med | No effective login throttle | `config/settings.py:126-133` | 110 wrong passwords, no 429 (shared 100/min anon limit, about 800 ms per login) |
| M-11 | Med | Debug-only CORS regex allows any `*.e2b.app` with credentials | `config/settings.py:112` | `Origin: https://1234-attacker-sandbox.e2b.app` allowed |
| M-12 | Med | Swagger/ReDoc/schema public and incomplete | `config/urls.py:20-22` | 200 without auth; 16 views undocumented (W002); 8 computed fields typed as string |
| M-13 | Med | Sale/order/expense lists unpaginated | sales, orders, expenses views | `/sales/` 199 KB for 290 sales |
| L-1 | Low | Login with missing fields returns 401 not 400 | `accounts/views.py:23-27` | |
| L-2 | Low | Create-design response shows qty 0 / avg 0 (stored qty is 3) | `inventory/views.py:73` | |
| L-3 | Low | Expense `date` required; `setdefault` is dead code | `expenses/serializers.py:46` | |
| L-4 | Low | Expense mode `Other` rejected, sales accept it | `expenses/models.py:8` | |
| L-5 | Low | Future-dated expenses (2099) accepted | expenses | |
| L-6 | Low | Settings accept `default_payment=Bitcoin`, `currency=ZZZ` | `core/serializers.py:7` | |
| L-7 | Low | Backup import error leaks exception text | `core/views.py:157` | message: `Restore failed: 'id'` |
| L-8 | Low | Free-poster promotion auto-applied when `promotion_code` omitted, incl. CSV import | `sales/services.py:71`, `delivery/services.py:39` | 3 posters: charged 3, 4 deducted. Frontend agrees; confirm business rule |
| L-9 | Low | Nested validation errors shown as raw Python dict | `core/exceptions.py:42` | `customer: {'address': ErrorDetail(...)}` |
| L-10 | Low | Access token valid after logout | accounts | |
| L-11 | Low | Staff see cost/profit fields in sales | `sales/serializers.py` | |

---

## 5. Frontend (code review, build, lint; not clicked in a browser)

| ID | Sev | Issue | File |
|---|---|---|---|
| F-1 | Med | Cancel sale with empty reason fails: UI says optional, API requires it | `src/pages/Sales.jsx:198` |
| F-2 | Med | Double-submit possible on Restock, Damage, Expense, Delete, Cancel sale, Settings rules/categories, delivery modal | `RestockDialog.jsx:37-46`, `Expenses.jsx:262-275`, others |
| F-3 | Med | Expense dialog resets typed input when a toast disappears | `Expenses.jsx:233, 246-257` |
| F-4 | Med | Two tabs log each other out on refresh; 429/5xx on refresh logs user out | `src/lib/api.js:42-80` |
| F-5 | Med | Logout after access token expiry never revokes refresh token (valid 14 days) | `AppContext.jsx:82` |
| F-6 | Med | Non-JSON response crashes the app | `src/lib/api.js:83-93` |
| F-7 | Med | CSV export formula injection (`=`, `+`, `-`, `@`) | `src/lib/utils.js:62-65` |
| F-8 | Med | Order payable amount computed client-side; typed override persists after cart changes | `NewOrderDialog.jsx:71, 285-290` |
| F-9 | Med | Sale success toast shows client-computed totals | `NewSale.jsx:159` |
| F-10 | Low | Dead "sold as sale" link; "Cancelled ." text | `DeliveryDetailsModal.jsx:180`, `Sales.jsx:212` |
| F-11 | Low | Low-stock threshold differs from server; "Min Stock" export always 0 | `Inventory.jsx:84, 107` |
| F-12 | Low | Mobile checkout bar hidden behind action bar | `NewSale.jsx:423`, `MobileActionBar.jsx:7` |
| F-13 | Low | Single 1.07 MB bundle, seed data shipped, unused Google Fonts, fixed 650 ms skeleton | build, `AppContext.jsx:3`, `index.html` |
| F-14 | Low | 54 lint warnings, stale README, dead components, Vite preview `allowedHosts: true` | lint, `vite.config.js` |

Potential risks, not verified: Gujarati/Devanagari customer names may be rejected; no idempotency key on sale creation; O(days x sales) chart calculation; `npm audit` not run.

---

## 6. Database

- Good: stock cannot go negative (DB constraint); unique codes; `PROTECT` foreign keys; row locking: 10 parallel sales on 3 copies gave exactly 3 successes, stock 0; failed backup import rolls back fully; backup round-trip preserves record counts.
- Issues: counter collision after restore (H-3); batch-code race (M-4); no DB check on expense amount >= 0 (H-5); sale/order status not constrained at DB level; case-insensitive category uniqueness relies on MySQL collation; restore skips stock ledger.
- Performance (not measured at scale): dashboard loads all completed sales into Python for monthly series; stock value computed in a Python loop. No obvious N+1 on lists.

## 7. Production configuration

- `check --deploy`: W004 (no HSTS), W008 (no SSL redirect), W009 (weak SECRET_KEY), W012 (session cookie not secure), W016 (CSRF cookie not secure).
- `.env` uses MariaDB `root` with empty password.
- No gunicorn/nginx/Docker config, no static-file serving (no whitenoise); media served only when `DEBUG=True`.
- Console-only logging; no error tracking; admin at default `/admin/`.
- No production API base URL for the frontend.
- Dependencies pinned and current; no reason found to upgrade (but `pip-audit` / `npm audit` were not run).

## 8. Passed (actually tested)

JWT tampering, `alg=none`, expiry, rotation and blacklist; SQL injection probes; 401 on all 22 protected endpoints; mass-assignment role escalation blocked; staff blocked from owner-only endpoints; oversell race protection; atomic CSV imports; backup round-trip counts; security headers present; untrusted origins blocked; configured frontend origin allowed.

## 9. Not tested, and why

- Payments, webhooks, email/SMS/notifications: none exist in the codebase.
- Real browser UI and responsive rendering: no browser automation run.
- Image/receipt uploads (no size limit in code): no multipart tests.
- Demo reset execution: only the permission check, to avoid wiping data.
- HTTPS behaviour, real deployment, sustained load: no deployment config; only bursts of up to 10 parallel requests.
- `pip-audit`, `npm audit`; repo-root scripts `api_smoke.py`, `e2e_order.py`, `schema.yaml`.

## 10. Prioritized fixes before deployment

1. Remove or lock down public signup (C-1).
2. New random SECRET_KEY; `DEBUG=False`, `DEMO_MODE=False`; fail on insecure settings; remove debug CORS regex (C-2, C-3, M-11).
3. Production server setup: gunicorn sync workers or `CONN_MAX_AGE=0`, reverse proxy, static files, HTTPS settings (H-1, section 7).
4. Validate and cap date ranges; return 400 for all bad query params (H-2, M-1).
5. Reject negative expenses (H-5).
6. Fix restore counters and history (H-3).
7. Keep order and sale cancellation in sync (H-4).
8. Decide and enforce the staff permission model, incl. back-dated sales (H-6).
9. Frontend: stop loading whole DB via backup export, fix Settings autosave, confirm restore, hide reset, move tokens out of localStorage, add CSP (H-7 to H-10).
10. Category-change 500, discount-rule 500, batch race, gross-profit formula (M-2 to M-5).
11. Login throttling, session revocation on password change, password reset (M-8 to M-10).
12. Double-submit guards, cancel-reason mismatch, CSV formula escaping (F-1, F-2, F-7).
13. Add tests for accounts, core, expenses, dashboard, reports; run `pip-audit` and `npm audit`; then Low items.

## Appendix: artifacts

- Scratch DB `rang_poster_qa_audit` (can be dropped).
- Test scripts and raw results in `C:\Users\iRoid\AppData\Local\Temp\claude\s\456014574576\scratchpad\` (`qa_api.py`, `qa_api2.py`, `qa_results.json`, `qa_results2.json`).
- Incident: during testing the API server exhausted the local MariaDB connection limit (H-1); the server was stopped and connections returned to normal.

No code has been changed. Awaiting approval before any fixes.
