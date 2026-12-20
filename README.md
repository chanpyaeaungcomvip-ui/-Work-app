# TaskShop — Order Task Web App

Full-stack Order Task Manager using **React + Tailwind CSS**, **Node.js + Express**, and **PostgreSQL (`taskshop`)**.

## Stack

| Layer | Technology |
|-------|------------|
| Frontend | React (Vite), Tailwind CSS, React Router, Axios |
| Backend | Node.js, Express, JWT, bcrypt |
| Database | PostgreSQL — `taskshop` |

## Features (Wallet + Order Task Platform)

### Customer (`/app`) — mobile bottom nav + desktop sidebar
- Dashboard: Available / Frozen balance, commission, daily tasks 12/30, level
- Order Tasks: daily limit **30** (backend enforced), commission = Order Amount × Level Rate
- Task History, Commission Details, Level & VIP
- Wallet: Deposit / Withdraw / Bank link / Transaction ledger
- Company Rules, Profile, Notifications

### Admin (`/admin`)
- Orders, Tasks, Customers
- Deposit / Withdrawal approval (credits only after approve; withdrawal reserves first)
- Bank account verification
- Reports

### Money rules
- **Available** = spendable / withdrawable
- **Frozen** = reserved (e.g. pending withdrawal)
- Deposit → Available only after Admin approve
- Withdrawal → reserve from Available; approve debits frozen; reject releases back
- Commission credited via wallet ledger + idempotency keys (no double pay)

### Levels
VIP names, rates, and daily task limits are stored in `levels` and edited in Admin → Levels.

## Folder Structure

```
Shopordertask/
├── frontend/          # React + Tailwind
├── backend/           # Express API
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── sql/migrateAll.js
│   ├── sql/schema.sql
│   ├── scripts/backup.js
│   └── server.js
└── README.md
```

## Setup

### 1. Environment

```bash
cd backend
copy .env.example .env
```

Required in `.env`:

```
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://USER:PASSWORD@HOST/neondb?sslmode=require
JWT_SECRET=use_a_long_random_secret_24_chars_min
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
```

Production also needs:

- `NODE_ENV=production`
- `CORS_ORIGIN` = real frontend origin(s)
- `JWT_SECRET` at least 24 random characters
- `UPLOAD_DIR` on a persistent disk/volume
- `BACKUP_DIR` for `npm run backup`
- `ADMIN_PASSWORD` when running first migrate (sets `admin@taskshop.com`)

### 2. Database migrate runbook

From `backend/`, run **one** command. It applies `schema.sql` then every `migrate_*.js` / SQL file in order, and records them in `schema_migrations` so re-runs skip finished steps.

```bash
cd backend
npm run migrate
```

Optional catalog products (~1000 SKUs):

```bash
npm run migrate -- --seed-catalog
```

or later:

```bash
npm run seed:catalog
```

Set admin password during migrate (recommended for a new server):

```bash
# PowerShell
$env:ADMIN_PASSWORD="your-strong-password"; npm run migrate
```

Do **not** run `sql/seed.js` on a live server (it creates demo staff/orders and prints demo passwords).

If a step fails, fix the error and run `npm run migrate` again. Already-applied ids are skipped.

### 3. Backend

```bash
cd backend
npm install
npm run dev
```

API: `http://localhost:5000`

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
```

App: `http://localhost:5173`

## Default Admin

`schema.sql` creates `admin@taskshop.com` with a default password for **local first boot only**. Change it immediately, or set `ADMIN_PASSWORD` when you run `npm run migrate`. Do not ship that default password in the UI.

## Uploads & backup

Receipts, banners, and chat images are stored under `backend/uploads` (or `UPLOAD_DIR`). Point `UPLOAD_DIR` at a mounted volume in production so files survive restarts.

Create a snapshot of uploads (and `pg_dump` if the PostgreSQL client is installed):

```bash
cd backend
npm run backup
```

Output: `backend/backups/<timestamp>/` with `uploads/`, `manifest.json`, and `database.sql` when `pg_dump` is available. If `pg_dump` is missing, copy the Neon/Postgres backup from the host dashboard as well. Schedule this (Task Scheduler / cron) at least daily.

## Going live (money)

1. Run `npm run migrate` on the production database.
2. Set strong `JWT_SECRET`, `CORS_ORIGIN`, `ADMIN_PASSWORD` / change admin password.
3. Persist `UPLOAD_DIR` and schedule `npm run backup`.
4. Put HTTPS in front of the API and the Vite `dist` build (nginx, Caddy, or a host reverse proxy).
5. Frozen/banned accounts cannot log in or call APIs. Guest chat is rate-limited.

## API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Current user |
| GET/POST | `/api/orders` | List / create orders |
| PUT/DELETE | `/api/orders/:id` | Update / delete order |
| GET/POST | `/api/tasks` | List / create tasks |
| PUT/DELETE | `/api/tasks/:id` | Update / delete task |
| GET | `/api/dashboard/stats` | Dashboard stats |
| GET | `/api/dashboard/reports` | Daily/monthly reports |
| CRUD | `/api/users` | User management (admin) |

## Roles

| Role | Access |
|------|--------|
| Admin | Full access including Users |
| Staff | Dashboard, Orders, Tasks, Reports |
| Customer | Own orders / related tasks |

# my-work-pj
