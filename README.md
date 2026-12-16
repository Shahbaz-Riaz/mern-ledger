# Ledger — MERN + TypeScript

A digital ledger book modelled on a traditional accountant's ledger: multiple
accounts in a sidebar, a ruled ledger page per account with a running Dr/Cr
balance, and Print / PDF / CSV export.

The app is fully working for a **single bookkeeper on one machine**: accounts
and entries are persisted in MongoDB, running balances are computed and stored
on the server, and the UI is a hand-styled ledger page rather than a dashboard.

> **Project status:** single-user, unauthenticated MVP. A security backlog,
> known bugs, and a phased roadmap live in [PLAN.md](./PLAN.md).

---

## Features

- **Multiple accounts** — create, select, and delete accounts, each with an
  opening balance and a Dr/Cr opening type.
- **Ledger entries** — date, particulars, folio, and a single debit *or*
  credit amount per row.
- **Server-computed running balance** — every write recalculates the account
  in date order and persists each row's balance and Dr/Cr side. Reads are a
  plain sorted query.
- **Inline editing** — add an entry in the blank row at the bottom of the
  table, double-click any row to edit it, hover to delete it.
- **Exports** — browser print (print-optimised CSS), client-side PDF
  (`jsPDF` + `jspdf-autotable`), and a CSV stream from the API.
- **Responsive** — below 900 px the sidebar becomes a horizontal account
  strip and the ledger table scrolls inside its card.
- **Dockerised** — one `docker compose up --build` starts MongoDB, the API,
  and the nginx-served frontend.

---

## Tech stack

| Layer     | Technology                                                                 |
| --------- | -------------------------------------------------------------------------- |
| Backend   | Node.js, Express 4, TypeScript 5, Mongoose 8                               |
| Database  | MongoDB 7                                                                  |
| Frontend  | React 18, TypeScript, Vite 8 (no UI framework — custom CSS)                |
| Export    | `jspdf` + `jspdf-autotable` (client PDF), API-generated CSV, `window.print()` |
| Styling   | Hand-written CSS with `EB Garamond` / `Playfair Display` from Google Fonts |
| Packaging | Docker multi-stage builds, nginx reverse proxy, Docker Compose             |

---

## Architecture

```
Browser
  │
  │  http://localhost:5173
  ▼
Frontend (React + Vite build)
  │
  │  /api/*  ── Vite dev proxy (local) or nginx proxy (Docker)
  ▼
Backend (Express, :5000)
  │
  │  Mongoose
  ▼
MongoDB (mongo:7, named volume mongo_data)
```

The frontend always calls a **relative** `/api` path. There is no CORS or API
URL configuration required in either mode:

- **Local dev:** Vite proxies `/api` → `http://localhost:5000`
  (`frontend/vite.config.ts`).
- **Docker:** nginx proxies `/api/` → `http://backend:5000/api/`
  (`frontend/nginx.conf`).

---

## Repository layout

```
docker-compose.yml              mongo + backend + frontend
README.md                       this file
PLAN.md                         bug list, security backlog, roadmap

backend/
  Dockerfile                    build stage → runtime stage (node:20-alpine)
  nodemon.json
  tsconfig.json
  .env.example                  PORT, MONGO_URI, CLIENT_ORIGIN
  src/
    index.ts                    Express bootstrap, CORS, route mounting
    config/db.ts                Mongoose connection
    models/
      Account.ts                name, openingBalance, openingType
      Entry.ts                  account, date, particulars, folio, debit,
                                credit, drOrCr, balance, order
    controllers/
      accountController.ts      list / create / update / delete accounts
      entryController.ts        list / create / update / delete entries + CSV
    routes/
      accountRoutes.ts          /api/accounts
      entryRoutes.ts            /api/accounts/:accountId/entries
    middleware/errorHandler.ts  asyncHandler + centralised error responses
    utils/recalculateBalances.ts running-balance recompute
    types/index.ts              shared DTO types
  dist/                         local build output (git-ignored — see note below)

frontend/
  Dockerfile                    Vite build → nginx runtime
  nginx.conf                    SPA fallback + /api reverse proxy
  vite.config.ts                dev server + /api proxy
  src/
    main.tsx, App.tsx           app shell, account selection, CRUD handlers
    api/client.ts               typed fetch wrapper
    components/
      Sidebar.tsx               account list + new-account form
      LedgerBook.tsx            page header, toolbar, ledger table, footer total
      EntryRow.tsx              read + inline-edit row
      NewEntryRow.tsx           blank "add entry" row
    utils/exportPdf.ts          client-side PDF export
    styles/ledger.css           design tokens, ledger page, print, responsive
    types/index.ts              Account, Entry, NewEntryInput
```

> **Note on `backend/dist`:** `dist/` is git-ignored and not part of the
> Docker build from source, but a **stale build exists locally** that was
> produced from a version of the code with JWT authentication
> (`authController`, `User`, `authenticate`, `authRoutes`,
> `assignLegacyAccounts`). Those TypeScript sources are **not** in `src/`.
> Do not run `npm start` against that folder; rebuild first. See
> [PLAN.md](./PLAN.md#p0--correctness-bugs-to-fix-first).

---

## Getting started

### Option A — Docker Compose (recommended)

Requires only Docker Desktop / Docker Engine with Compose v2.

```bash
docker compose up --build
```

| Service    | Description                                            | URL                     |
| ---------- | ------------------------------------------------------ | ----------------------- |
| `mongo`    | MongoDB 7 with the named volume `mongo_data`           | internal only           |
| `backend`  | Express API (`backend/Dockerfile`)                     | http://localhost:5000   |
| `frontend` | Built React app served by nginx (`frontend/Dockerfile`) | http://localhost:5173   |

Open **http://localhost:5173**, create an account from the sidebar, and start
adding entries.

Useful commands:

```bash
docker compose up --build -d     # start in the background
docker compose logs -f           # follow logs
docker compose down              # stop (data is kept)
docker compose down -v           # stop and wipe the MongoDB volume
```

### Option B — Local development

Prerequisites: **Node.js ≥ 20.19** (Vite 8 requirement) and a MongoDB instance
(local, Docker, or Atlas).

#### 1. MongoDB

```bash
docker run -d --name ledger-mongo -p 27017:27017 mongo:7
```

Or use an existing MongoDB/Atlas connection string.

#### 2. Backend

```bash
cd backend
cp .env.example .env      # adjust MONGO_URI if needed
npm install
npm run dev               # http://localhost:5000
```

#### 3. Frontend

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

Open http://localhost:5173. The Vite dev server proxies `/api` to the backend.

---

## Configuration

Backend environment variables (`backend/.env`):

| Variable        | Default                              | Purpose                                            |
| --------------- | ------------------------------------ | -------------------------------------------------- |
| `PORT`          | `5000`                               | HTTP port for the API                              |
| `MONGO_URI`     | `mongodb://127.0.0.1:27017/ledger_app` | MongoDB connection string                        |
| `CLIENT_ORIGIN` | `http://localhost:5173`              | Allowed CORS origin                                |

Frontend:

| Variable       | Default | Purpose                                                        |
| -------------- | ------- | -------------------------------------------------------------- |
| `VITE_API_URL` | `/api`  | Override only if the API is on a different host during dev     |

No frontend env file is needed for Docker or the default local setup.

---

## Data model

### Account

| Field            | Type                | Notes                                      |
| ---------------- | ------------------- | ------------------------------------------ |
| `_id`            | ObjectId            |                                            |
| `name`           | string, required    | Trimmed                                    |
| `openingBalance` | number, default 0   | Stored as a non-negative amount            |
| `openingType`    | `"Dr"` \| `"Cr"`    | Defaults to `Dr`                           |
| `createdAt`      | Date                | Used to order the sidebar / page numbers   |

### Entry

| Field         | Type             | Notes                                                        |
| ------------- | ---------------- | ------------------------------------------------------------ |
| `_id`         | ObjectId         |                                                              |
| `account`     | ObjectId → Account | Indexed                                                    |
| `date`        | Date             | Defaults to now if omitted                                  |
| `particulars` | string, required | Trimmed                                                     |
| `folio`       | string           | Optional                                                    |
| `debit`       | number, default 0 | Non-negative; never both debit and credit on one entry      |
| `credit`      | number, default 0 | Non-negative                                               |
| `drOrCr`      | `"Dr"` \| `"Cr"` | **Computed and persisted** on every write                   |
| `balance`     | number, default 0 | Absolute running balance (sign lives in `drOrCr`)          |
| `order`       | number, required | Insertion sequence, tie-breaker for same-day entries         |

Compound index: `{ account: 1, date: 1, order: 1 }`.

---

## How balances are calculated

A ledger's running balance depends on every preceding entry, so the server
recomputes the whole account whenever an entry is created, edited, or deleted
(`backend/src/utils/recalculateBalances.ts`):

1. Start from the opening balance: `+openingBalance` for `Dr`,
   `-openingBalance` for `Cr`.
2. Walk entries sorted by `date` then `order`.
3. For each entry: `signed += debit - credit`.
4. Persist `balance = |signed|` and `drOrCr = signed >= 0 ? "Dr" : "Cr"`
   using one `bulkWrite`.

Positive means a debit balance, negative a credit balance — the standard
signed-ledger convention. Reads are then a trivial sorted find, so the UI and
database can never disagree about a balance.

### Worked example

| Step                  | Signed | Stored balance | Side |
| --------------------- | -----: | --------------: | ---- |
| Opening (Dr 1,000)    | +1,000 | —              | —    |
| Sale, debit 250       | +1,250 | 1,250.00       | Dr   |
| Payment, credit 400   |   +850 |   850.00       | Dr   |
| Purchase, credit 1,000|   −150 |   150.00       | Cr   |

The opening balance has no row of its own; it is included in every entry's
balance and shown in the footer when the account has no entries.

---

## API

Base URL: `http://localhost:5000/api` (or the same origin under `/api`
through the proxy). All requests and responses are JSON except the CSV export.

> The API is currently **unauthenticated**. Every caller sees every account.
> This is the single biggest gap before any multi-user or internet-facing
> deployment — see [PLAN.md](./PLAN.md).

| Method | Path                                            | Purpose                              |
| ------ | ----------------------------------------------- | ------------------------------------ |
| GET    | `/health`                                       | Liveness check (`{ "status": "ok" }`) |
| GET    | `/accounts`                                     | List accounts (oldest first)         |
| POST   | `/accounts`                                     | Create an account                    |
| PATCH  | `/accounts/:id`                                 | Update name / opening balance / type |
| DELETE | `/accounts/:id`                                 | Delete the account **and its entries** |
| GET    | `/accounts/:accountId/entries`                  | List entries (date, insertion order) |
| POST   | `/accounts/:accountId/entries`                  | Create an entry                      |
| PATCH  | `/accounts/:accountId/entries/:entryId`         | Update an entry                      |
| DELETE | `/accounts/:accountId/entries/:entryId`         | Delete an entry                      |
| GET    | `/accounts/:accountId/entries/export/csv`       | Download the ledger as CSV           |

### Create an account

```bash
curl -X POST http://localhost:5000/api/accounts \
  -H "Content-Type: application/json" \
  -d '{"name":"Cash","openingBalance":1000,"openingType":"Dr"}'
```

### Add an entry

```bash
curl -X POST http://localhost:5000/api/accounts/<accountId>/entries \
  -H "Content-Type: application/json" \
  -d '{"date":"2026-11-25","particulars":"Invoice #1042","folio":"F-12","debit":250,"credit":0}'
```

### Error shape

```json
{ "message": "Account not found." }
```

The API returns `400` for validation failures it checks explicitly, `404` for
missing resources, and `500` (with a logged stack trace) for everything else.

---

## Using the app

| Action              | How                                                                 |
| ------------------- | ------------------------------------------------------------------- |
| Create an account   | **+ New account** in the sidebar; set opening balance and Dr/Cr      |
| Select an account   | Click it in the sidebar                                              |
| Add an entry        | Fill the blank bottom row, press **Enter** or **＋**                  |
| Edit an entry       | **Double-click** a row, then **✓** to save or **✕** to cancel        |
| Delete an entry     | Hover the row and click **✕** (no confirmation)                      |
| Delete an account   | Hover it in the sidebar and click **✕** (asks for confirmation)      |
| Print               | **Print** — sidebar, toolbar, and form rows are hidden by print CSS  |
| Export PDF          | **Export PDF** — generated in the browser                            |
| Export CSV          | **Export CSV** — streamed by the API                                 |

Dates are displayed in `en-GB` format (`dd/mm/yyyy`). Amounts use two decimals
with no currency symbol.

---

## Scripts

### Backend (`backend/`)

| Script        | Command                              | Purpose                    |
| ------------- | ------------------------------------ | -------------------------- |
| `npm run dev` | `nodemon --exec ts-node src/index.ts` | Dev server with reload     |
| `npm run build` | `tsc -p tsconfig.json`             | Compile to `dist/`         |
| `npm start`   | `node dist/index.js`                 | Run the compiled build     |
| `npm run lint` | `tsc --noEmit`                      | Type-check only            |

### Frontend (`frontend/`)

| Script           | Command        | Purpose                     |
| ---------------- | -------------- | --------------------------- |
| `npm run dev`    | `vite`         | Dev server on :5173         |
| `npm run build`  | `tsc -b && vite build` | Type-check + production build to `dist/` |
| `npm run preview`| `vite preview` | Serve the production build  |
| `npm run lint`   | `tsc --noEmit` | Type-check only             |

There is currently **no test runner** in either package.

---

## Known limitations

These are tracked with severity and fixes in [PLAN.md](./PLAN.md).

- **No authentication or multi-tenancy** — anyone who can reach the API can
  read and modify every account.
- **Money is stored as a JavaScript `number`** — floating-point storage can
  introduce rounding drift; `Decimal128` or integer minor units is safer.
- **Date-only values can shift a day** outside UTC because `Date` values are
  rendered with the viewer's local timezone.
- **Running balances are recomputed without a transaction** — an entry write
  can succeed while a later recalculation fails, leaving stale balances.
- **`order` is assigned with a read-then-write** — concurrent creates can
  collide, making same-day ordering non-deterministic.
- **Edit validation is incomplete** — a PATCH that supplies only one side can
  leave an entry with both `debit > 0` and `credit > 0`.
- **No pagination, search, filtering, or reporting.**
- **No tests, no CI, no request logging or rate limiting.**
- **UI gaps** — no account rename form (the API supports it), no entry delete
  confirmation, no loading/skeleton states, no URL routing.
- **`frontend/Dockerfile` uses `npm ci --legacy-peer-deps`** (uncommitted
  change); verify whether it is still needed before committing.

---

## Troubleshooting

| Symptom | Fix |
| ------- | --- |
| `MongooseServerSelectionError` / connection refused | Start MongoDB, or fix `MONGO_URI` |
| Backend exits asking for `JWT_SECRET` | You are running a **stale `dist/`** from an older auth build. Delete `backend/dist`, then `npm run dev` or `npm run build` |
| Port 5000 / 5173 / 80 already in use | Stop the conflicting process or remap the port in `docker-compose.yml` |
| `npm ci` fails on peer dependencies | The working tree has an uncommitted `--legacy-peer-deps` change; `jspdf-autotable@5` accepts `jspdf@4`, so try plain `npm ci` first, then commit the flag only if required |
| Vite refuses to start | Use Node ≥ 20.19 (Vite 8 requirement) |
| Dates look one day early/late | Known timezone behaviour; see the date-handling item in `PLAN.md` |
| Docker data seems stale | `docker compose up --build`; reset everything with `docker compose down -v` |

---

## Roadmap

The prioritised backlog — P0 correctness bugs, P1 security/data integrity,
P2 UX, P3 quality/infrastructure, P4 features, plus milestones and acceptance
criteria — is maintained in **[PLAN.md](./PLAN.md)**.

Near-term headline items:

1. Remove/resolve the stale auth build and finish (or delete) the auth feature.
2. Fix date-only handling and edit-validation bugs.
3. Wrap balance recomputation and account deletion in MongoDB transactions.
4. Add a validation layer (Zod), consistent HTTP errors, and rate limiting.
5. Add tests, ESLint/Prettier, and CI.
6. Add account editing, entry delete confirmation, loading states, and
   URL-based routing.

---

## License

No license file is present. Treat this as private/unlicensed until one is
added.
