# UMYFind API – Campus Lost & Found backend

REST API for **UMYFind – Aplikasi Pelaporan dan Pencarian Barang Hilang di Lingkungan Kampus**.

| | |
| --- | --- |
| Student | Mohammed Mansoor Abdullah Abdo – NIM 20240140145 |
| Course | Mobile App Development 2026 |
| Lecturer | HARIS, S.T., M.Eng. |
| Mobile repository | [0145_UMYFind](https://github.com/mansoor-techno/0145_UMYFind) (Android app, Jetpack Compose) |
| API repository | This repository |

This backend was first built in the `backend/` folder of the mobile repository. It was moved here with its full commit history, as the lecturer asked for a separate API repository.

## Tech stack

| Part | Technology |
| --- | --- |
| Runtime | Node.js 20, Express |
| Database | PostgreSQL in the cloud on Neon (pg) |
| Auth | JWT access token (15 min) + rotating refresh token (7 days), bcrypt |
| Uploads | multer, JPG or PNG up to 5 MB, random file names |

## Project structure

```
database/schema.sql      PostgreSQL tables (SRS 6.1)
database/seed.sql        Admin account and default categories
database/init.js         Runs schema.sql or seed.sql (npm run db:init / db:seed)
database/demo.js         Demo students, reports and claims (npm run db:demo)
database/backup.js       Backup with pg_dump into backups/ (npm run db:backup)
src/config/              Environment and PostgreSQL pool
src/routes/              URL -> controller
src/controllers/         Request handling and validation
src/models/              SQL queries
src/middleware/          JWT auth, role check, photo upload, errors
src/utils/               Response envelope, validators, tokens, dates
uploads/                 Uploaded report photos (not committed)
```

## How to run

1. Create a project on [Neon](https://neon.tech) and copy its connection string (any PostgreSQL server also works).
2. Install and configure:

```bash
npm install
cp .env.example .env      # on Windows: copy .env.example .env
# open .env and set DATABASE_URL (from Neon) and a long JWT_SECRET
npm run db:init           # creates the tables
npm run db:seed           # adds the admin account and categories
npm run db:demo           # optional: demo students, reports and claims
npm start                 # API on http://localhost:3000
```

Check it works: open http://localhost:3000/api/health in a browser.
The Android emulator reaches this server at `http://10.0.2.2:3000/api/`.

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@umyfind.ac.id | Admin12345 |
| Student | aisyah@umyfind.test | Student12345 |
| Student | dewi@umyfind.test | Student12345 |

`npm run db:demo` rebuilds the demo data. It replaces only the `@umyfind.test` accounts and what they posted.

### Backup

`npm run db:backup` saves the whole database as an SQL file in `backups/` (not committed). It needs the PostgreSQL client tools (`pg_dump`) on the computer.

## REST API

All responses use `{ "success": true, "message": "...", "data": ... }`. Errors use `success: false` and may include field `errors`.

| Method | Endpoint | Role | Status |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Done |
| POST | `/api/auth/register` | Public | Done |
| POST | `/api/auth/login` | Public | Done |
| POST | `/api/auth/refresh` | Public | Done |
| POST | `/api/auth/logout` | Logged in | Done |
| GET | `/api/auth/me` | Logged in | Done |
| GET | `/api/categories?q=` | Logged in | Done |
| GET | `/api/categories/:id` | Logged in | Done |
| POST / PUT / DELETE | `/api/categories`, `/api/categories/:id` | Admin | Done |
| GET | `/api/reports?q=&type=&categoryId=&status=&from=&to=&page=` | Logged in | Done |
| GET | `/api/reports/mine` | Logged in | Done |
| GET | `/api/reports/:id` | Logged in | Done |
| POST | `/api/reports` (multipart, field `photo`) | Logged in | Done |
| PUT | `/api/reports/:id` (multipart) | Owner while OPEN, or admin | Done |
| DELETE | `/api/reports/:id` | Owner, or admin | Done |
| POST | `/api/reports/:id/claims` (multipart, optional `photo`) | Student | Done |
| GET | `/api/claims/mine?q=&status=&page=` | Student | Done |
| GET | `/api/claims?q=&status=&reportId=&page=` | Admin | Done |
| GET | `/api/claims/:id` | Claimant, Admin | Done |
| PUT | `/api/claims/:id` (multipart, `removePhoto=true` to clear) | Claimant while PENDING | Done |
| DELETE | `/api/claims/:id` | Claimant while PENDING | Done |
| PATCH | `/api/claims/:id/review` (`decision`, `note`) | Admin | Done |
| GET | `/uploads/:filename` | Public | Done |
| PATCH | `/api/reports/:id/status` (`status`: OPEN↔CLOSED, CLAIMED→RETURNED) | Admin | Done |
| GET | `/api/users?q=&active=true\|false&page=` | Admin | Done |
| POST | `/api/users` | Admin | Done |
| GET / PUT / DELETE | `/api/users/:id` (delete only without reports or claims) | Admin | Done |
| PUT | `/api/users/me` (`fullName`, `phone`) | Logged in | Done |
| PUT | `/api/users/me/password` (`currentPassword`, `newPassword`) | Logged in | Done |
| GET | `/api/admin/stats` | Admin | Done |

## Progress Mingguan (Weekly Progress)

### 📅 Minggu 1 / Week 1 (30 Nov 2026 – 6 Dec 2026)

- **Project setup** (`3e7339a`): Node.js project, `.env.example` configuration.
- **Database** (`e2328fa`): MySQL schema for users, categories, item reports, claim requests and refresh tokens, with init and seed scripts.
- **Backend foundation** (`4a4eb32`): JSON response envelope, input validators and central error handling.
- **Authentication** (`bc05797`): register, login, logout and `me`, JWT access token and rotating refresh token.
- **Authorization and categories** (`6703076`): role check middleware, categories API and server entry point.

### 📅 Minggu 2 / Week 2 (14 Dec 2026 – 20 Dec 2026)

- **Seed data as SQL** (`bf4b0cb`): `seed.sql` replaces `seed.js` (SRS 6.2).
- **Item reports API** (`1021cdf`, `faa44a0`, `565d8c2`, `7b3b7fc`): photo upload with multer (SEC-5), validation against category dynamic fields (REP-1 to REP-4), search with filters and paging, CRUDS endpoints with ownership rules.

### 📅 Minggu 3 / Week 3 (21 Dec 2026 – 27 Dec 2026)

- **Separate API repository** – `feature/api-repo-setup` (`da80b54`, `a2e7a65`, `f02508f`): as the lecturer asked, the backend moved here from the mobile repository with its commit history, plus its own `.gitignore` and README.
- **Claim requests (SRS 3.4)** – `feature/claims-api` (`36619a6`, `6a00f07`, `f57dd07`, `d830352`, `35089e9`): claim and review validation (CLM-3, CLM-8), claim model with search and approval in one database transaction (CLM-7, CLM-9, SAFE-2), claim endpoints for students and admins (CLM-1 to CLM-11), proof photos removed with their report.
- **Users, profile, dashboard and status (SRS 3.6, 3.9)** – `feature/users-dashboard-api` (`3d081b4`, `91fee14`, `71a24cc`, `440d3fd`): student search, admin edit, deactivate (logs the student out everywhere) and delete only without activity (USR-1 to USR-5), own profile and password change (USR-6), report status transitions (DSH-4), dashboard counters and newest reports (DSH-1, DSH-2).
- **PostgreSQL on Neon (SRS 6.1)** – `feature/postgres-neon` (`3e851a1`, `b32c7a0`, `4112949`, `a9cd24f`, `4627d2a`, `6c51b1e`): schema, seed and all queries moved from MySQL to PostgreSQL, connection through `DATABASE_URL`, demo data script with photos, backup script with `pg_dump` (SAFE-4).
