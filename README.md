# Work App

A full-stack order and task platform with customer and administration portals. The web client is built with React and Vite, the API uses Node.js and Express, and PostgreSQL stores application data. Capacitor configuration is included for Android and iOS builds.

## Features

### Customer portal

- View account dashboard, balance, commissions, levels, and task progress.
- Complete assigned order tasks and review task and commission history.
- Manage wallet requests, linked bank details, profile, and notifications.
- View platform rules and contact support through live chat.

### Admin portal

- Manage orders, tasks, customers, staff, and catalog products.
- Review deposit, withdrawal, and bank-account requests.
- Configure commissions, levels, banners, platform settings, and policies.
- View reports, activity, and support conversations.
- Apply role-based access controls to staff accounts.

### Platform safeguards

- PostgreSQL migrations are tracked so applied migrations are not repeated.
- Wallet changes are recorded in a transaction ledger; task completion supports idempotency keys.
- Pending withdrawals reserve funds until they are approved or rejected.
- Authentication uses JWTs; production deployments should use HTTPS and strong secrets.

## Technology

| Area | Technologies |
| --- | --- |
| Web client | React, Vite, Tailwind CSS, React Router, Axios |
| API | Node.js, Express, JWT |
| Database | PostgreSQL |
| Mobile wrapper | Capacitor for Android and iOS |

## Repository layout

```text
.
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── services/
│   ├── sql/
│   └── server.js
├── deploy/
├── frontend/
│   ├── android/
│   ├── ios/
│   └── src/
└── README.md
```

## Requirements

- Node.js and npm (use a current supported Node.js LTS release).
- PostgreSQL, either local or hosted.
- For native Android builds: Android Studio/SDK and a compatible JDK.
- For native iOS builds: macOS and Xcode.

## Local development

### 1. Configure the API

```bash
cd backend
cp .env.example .env
```

Set `DATABASE_URL`, `JWT_SECRET`, and `ADMIN_PASSWORD` in `backend/.env` before the first migration of a fresh database. Use a database dedicated to development. Keep credentials and other secrets out of source control.

Common settings:

| Variable | Purpose |
| --- | --- |
| `PORT` | API port (defaults to `5000`) |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret used to sign authentication tokens |
| `JWT_EXPIRES_IN` | Token lifetime |
| `CORS_ORIGIN` | Comma-separated allowed frontend origins |
| `UPLOAD_DIR` | Persistent location for uploaded files |
| `BACKUP_DIR` | Location for generated backups |
| `ADMIN_PASSWORD` | Required to create the initial administrator on a fresh database; also updates its password on migration |
| `DEVELOPER_PASSWORD` | Required only when `npm run seed:developer` creates a developer account |

### 2. Install dependencies and migrate the database

```bash
cd backend
npm install
npm run migrate
```

The migration command applies the schema and pending migration files. On a fresh database, it creates the initial administrator only when `ADMIN_PASSWORD` is set. Existing databases retain their current administrator password unless a new `ADMIN_PASSWORD` is supplied.

Optional catalog seed:

```bash
npm run seed:catalog
```

Do not run demo seed scripts against a production database. Demo seed scripts are kept out of this repository because they contain fixed sample credentials and data.

### 3. Start the API

```bash
cd backend
npm run dev
```

The API listens on `http://localhost:5000` by default.

### 4. Start the web client

In another terminal:

```bash
cd frontend
npm install
```

For local development, the Vite development server proxies `/api` requests to `http://localhost:5000`. To point the client at another API, configure `VITE_API_URL` in the appropriate local environment file.

```bash
npm run dev
```

Open `http://localhost:5173`.

## Useful commands

### Frontend

```bash
npm run build
npm run lint
```

### Backend

```bash
npm run migrate
npm run backup
```

The backup command writes database and upload snapshots under `BACKUP_DIR` (or its configured default). Store backups securely and outside the public web root.

## Mobile builds

The frontend includes Capacitor Android and iOS projects. Configure `VITE_API_URL` to an API address reachable by the device; `localhost` on a phone refers to the phone itself, not the development computer. Then build the web client and synchronize Capacitor assets using the project scripts and the installed platform SDK.

## Production checklist

- Use a dedicated production database and apply migrations intentionally.
- Set a unique, strong `JWT_SECRET`, production `CORS_ORIGIN`, and administrator password.
- Serve the app and API over HTTPS.
- Store uploads and backups on persistent storage with restricted access.
- Never commit `.env` files, API keys, passwords, database dumps, user data, or signing keys.
- Review permissions, database access, and backup/restore procedures before launch.

## API

The API is mounted under `/api`. Common endpoints include authentication (`/api/auth`), customer functions (`/api/customer`), administration (`/api/admin`), orders (`/api/orders`), tasks (`/api/tasks`), and user management (`/api/users`). See the route files under `backend/routes/` for the current endpoint definitions.

## License

Proprietary — all rights reserved. No license is granted. Any use, copying,
modification, or redistribution requires prior written permission from the
copyright holder. See [LICENSE](./LICENSE).
