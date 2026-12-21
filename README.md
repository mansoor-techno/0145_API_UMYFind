# UMYFind API – Campus Lost & Found backend

REST API for **UMYFind – Aplikasi Pelaporan dan Pencarian Barang Hilang di Lingkungan Kampus**.

| | |
| --- | --- |
| Student | Mohammed Mansoor Abdullah Abdo – NIM 20240140145 |
| Course | Mobile App Development 2026 |
| Lecturer | HARIS, S.T., M.Eng. |
| Mobile repository | [0145_UMYFind-](https://github.com/mansoor-techno/0145_UMYFind-) (Android app, Jetpack Compose) |
| API repository | This repository |

This backend was first built in the `backend/` folder of the mobile repository. It was moved here with its full commit history, as the lecturer asked for a separate API repository.

## Tech stack

| Part | Technology |
| --- | --- |
| Runtime | Node.js 20, Express |
| Database | MySQL 8.0 (mysql2) |
| Auth | JWT access token (15 min) + rotating refresh token (7 days), bcrypt |
| Uploads | multer, JPG or PNG up to 5 MB, random file names |

## Project structure

```
database/schema.sql      MySQL tables (SRS 6.1)
database/seed.sql        Admin account and default categories
database/init.js         Runs schema.sql or seed.sql (npm run db:init / db:seed)
src/config/              Environment and MySQL pool
src/routes/              URL -> controller
src/controllers/         Request handling and validation
src/models/              SQL queries
src/middleware/          JWT auth, role check, photo upload, errors
src/utils/               Response envelope, validators, tokens
uploads/                 Uploaded report photos (not committed)
```

## How to run

1. Start MySQL 8 (for example from XAMPP).
2. Install and configure:

```bash
npm install
cp .env.example .env      # on Windows: copy .env.example .env
# open .env and set DB_PASSWORD and a long JWT_SECRET
npm run db:init           # creates the umyfind database and tables
npm run db:seed           # adds the admin account and categories
npm start                 # API on http://localhost:3000
```

Check it works: open http://localhost:3000/api/health in a browser.
The Android emulator reaches this server at `http://10.0.2.2:3000/api/`.

Demo admin: `admin@umyfind.ac.id` / `Admin12345`.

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
| | Users, dashboard, report status | | Week 3 |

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

- **Separate API repository**: backend moved here from the mobile repository with its commit history.
- Planned: claim requests API with admin review (SRS 3.4), user management and profile (SRS 3.6), dashboard statistics and report status (SRS 3.9).
