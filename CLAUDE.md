# Restaurant POS — Engineering Rules

## 0. Core Workflow
1. **Read before writing:** Read every target file and its callers before editing. Never guess endpoints, fields, columns, or event names—verify in code.
2. **Ask before assuming:** Stop and ask (offering a default) if a requirement is ambiguous, two behaviors conflict, or a change touches **money, taxes/GST, login, PINs, invoice numbering, backups/restore, or data deletion**.
3. **Minimal changes only:** Keep existing behavior identical unless requested. No drive-by refactors, renames, or cleanups.
4. **Leave the repo clean:** No dead code, commented-out code, unused files, `console.log`, or leftover `TODO`s.
5. **Never invent security:** Ask before changing who can access what.


---

## 1. Domain & Business Rules
- **Authentication:** Restaurant owner and root console logins use Gmail/email instead of phone numbers.
- **Multi-tenancy:** Each restaurant has its own SQLite file (`tenants/<id>.db`); central accounts live in `accounts.db`. Never copy live `.db` files manually (WAL mode)—use `node scripts/admin.js backup-all`.
- **Order lifecycle & additive sends:** `POST /api/orders` is additive on the server (merges same `menu_item_id` + `note`). Clients must send *only* new items, never a merged list.
- **Visit-based billing & reports:** Reports, GST, and exports are calculated per **visit (bill)** in the restaurant's local day (`tz_offset_min`), never per kitchen round.
- **Customer QR safety:** Server must always read item names and prices from the menu database, never from the customer client.
- **Money & GST:** Round only via `backend/src/lib/money.js` (`round2`, `taxOn`, `splitGst`, `withTax`) on backend and `lib/format/money` / `lib/orders/bill` on frontend. Do not alter `withTax` vs `splitGst` behavior without asking.
- **Safe deletion:** Archive/soft-delete entities with history (tables, parcel slots). Closed visit deletion requires admin PIN verification and writes to `deleted_records`.

---

## 2. Backend Rules
- **Strict downward layers:** `routes → services → repositories → db` (`lib/` and `config/` shared).
  - `routes`: Parse request, call one service, return JSON. No SQL or business logic.
  - `services`: All business rules; no `req`/`res` and no SQL; throw `fail(status, message, extra?)`.
  - `repositories`: Only place with SQL (`?` placeholders only; use `tx(() => ...)` for atomic operations).
  - `config/env.js`: Only reader of `process.env`.
- **No new dependencies** without asking first.
- **Access & feature guards:** Every route must declare `access.public | device | any | floor | admin | root`, and every staff route (`any`/`floor`/`admin`) must declare `feature.of(...)`. Never make a mutating route `public`.
- **Database migrations:** Never edit shipped migrations. Add a new numbered migration (`00N-*.js`) using `addColumn` and update the `schema_version` assertion in tests in the same commit.
- **Security:** Never return passwords/PINs; validate PINs via `lib/pin-rules`; allow only JPG/PNG/WEBP/GIF uploads (never SVG) wrapped with tenant context; keep in-memory maps bounded.

---

## 3. Frontend Rules
- **Strict downward layers:** `app → features (components) → feature hooks → api modules → http client` (with `state/`, `components/`, `hooks/`, `lib/`, `config/`, `types/` below).
  - Components only render and handle input (no `fetch`, sockets, or business rules).
  - `api/http.ts` is the only `fetch`; `config/env.ts` is the only reader of `process.env`.
  - Staff providers (`app/Providers`) must not wrap `/kiosk/:token` or `/root`.
- **TypeScript & lint:** `strict` mode with **zero** `any`, type-silencing `as` casts, `@ts-ignore`, `eslint-disable`, or lint warnings.
- **File size & structure:** Max **~150 lines per file**, one component per file, max **8 files per folder**. Use full imports from `src` (`lib/format/money`), relative imports only within the same folder.
- **State & network safety:**
  - Every async view needs loading, error (showing server `error`), and empty states.
  - Wrap all mutations in `useBusy` and fetches in `useAsync`.
  - Clean up all timers, intervals, and listeners (`useSocketEvent`).
  - Keep a single Socket.IO instance (`realtime/socket.ts`), make socket state updates idempotent, and refetch on reconnect (`useRefetchOnReconnect`).
- **Styling & cookies:** Use CSS theme variables and Tailwind `brand-*` classes (no hard-coded brand colors). Never read/write auth cookies in JS (`credentials: 'include'`). Do not set `Content-Type` manually on multipart uploads.

---

## 4. Definition of Done (Run Before Finishing)
Run all verification gates and paste their output before declaring a task complete:
- **Backend (`backend/`):** `npm test`
- **Frontend (`frontend/`):** `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`
- **Manual checks:** Verify ~150-line file limit, 8-file folder limit, zero `any`/casts, route access/feature guards, `useBusy` on mutations, and updated `CHANGES.md` / `ARCHITECTURE.md` / `BUG_REGISTER.md` if applicable.
