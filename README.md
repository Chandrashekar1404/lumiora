# Lumiora

**An AI-native Education Operating System for managing the operational lifecycle of educational institutions.**

Lumiora brings admissions, users, academics, attendance, finance, communication and reporting for training institutes, colleges, schools and coaching centres into one multi-organization platform.

> **Project status:** the Spring Boot backend is feature-complete for the MVP and covered by unit and integration tests. The React web app in `frontend/` covers all six roles and is covered by component tests. Not built yet: production hosting, paying fees online from the web app (the API supports it), file uploads for assignments and materials (they use links), and the AI layer.

---

## Contents

- [Features](#features)
- [Technology](#technology)
- [Quick start](#quick-start)
- [Web app](#web-app)
- [Configuration](#configuration)
- [Roles and access](#roles-and-access)
- [API overview](#api-overview)
- [Database and migrations](#database-and-migrations)
- [Testing](#testing)
- [Deployment](#deployment)
- [Project structure](#project-structure)
- [Documentation](#documentation)

## Features

| Area | What is implemented |
|---|---|
| Authentication | JWT access tokens (15 min) + rotating refresh tokens with reuse detection, logout (one/all devices), `/me`, change password, forgot/reset password by email, lockout after repeated failed logins |
| Organizations & users | Multi-organization data isolation, user administration with search/filter/pagination, activation, unlock, admin password reset |
| Admissions | Leads with counselor ownership, follow-ups, pipeline stats, and one-step conversion into a student + enrollment + fee account |
| Academics | Courses, batches (capacity enforced under row lock), enrollments, timetable with clash detection, study materials, assignments and grading, exams and results, certificates (PDF + public verification) |
| Attendance | Single and bulk marking, marking sheet per batch/day, summaries and attendance percentage |
| Finance | Fee accounts (auto-created from course fee on enrollment), discounts, payments with receipt numbers and PDF receipts, cancellations, overdue tracking, daily due/overdue reminders, Razorpay online payments with webhook |
| People | Student and trainer profiles, accountant and counselor directories, self-service views for every role |
| Communication | In-app notifications created automatically for enrollments, payments, fees, absences, exams, results, assignments, certificates and schedule changes; optional email via SMTP |
| Insights | Organization and finance dashboards, a role-specific dashboard for every user, period reports, CSV exports |
| Operations | Audit log of every change, consistent JSON errors, OpenAPI/Swagger UI, Flyway migrations, Docker image, GitHub Actions CI |

## Technology

| Layer | Technology |
|---|---|
| Language | Java 21 |
| Framework | Spring Boot 4.1 (Spring MVC, Spring Security, Spring Data JPA, Validation, Mail, Actuator) |
| Database | MySQL 8 with Flyway migrations |
| Auth | JJWT 0.13 access tokens + database-backed refresh tokens |
| Web app | React 19, TypeScript, Vite, Tailwind CSS 4, React Router, TanStack Query, Vitest |
| Documents | OpenPDF (receipts, certificates) |
| Payments | Razorpay Orders API + webhooks |
| API docs | springdoc-openapi (Swagger UI) |
| Build | Maven Wrapper, Docker, GitHub Actions |

## Quick start

Prerequisites: JDK 21, Docker (or a local MySQL 8), and Node 22.22.2+ or 24.15+ for the web app.

```bash
git clone https://github.com/Chandrashekar1404/lumiora.git
cd lumiora

# 1. Start MySQL
docker compose up -d mysql

# 2. Run the backend (dev profile is the default)
cd backend
export LUMIORA_BOOTSTRAP_ADMIN_PASSWORD='ChangeMe123'   # PowerShell: $env:LUMIORA_BOOTSTRAP_ADMIN_PASSWORD='ChangeMe123'
./mvnw spring-boot:run                                   # Windows: .\mvnw.cmd spring-boot:run
```

Then start the web app in a second terminal:

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
```

Sign in as `admin@lumiora.com`. As super admin, add an organization, then add its users under **Users**.

The API runs on `http://localhost:8080`:

- Swagger UI: `http://localhost:8080/swagger-ui.html`
- Health: `http://localhost:8080/actuator/health`

On first start Flyway creates the schema, the six roles are seeded, a SUPER_ADMIN `admin@lumiora.com` is created with the password you exported, and (dev profile only) a demo organization with the student `student@lumiora.com` / `Student@123`.

```bash
curl -s -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@lumiora.com","password":"ChangeMe123"}'
```

Use the returned `data.token` as `Authorization: Bearer <token>`. When it expires, call `POST /api/auth/refresh` with `data.refreshToken`.

To run MySQL and the backend in containers instead: `cp .env.example .env`, edit it, then `docker compose --profile app up -d --build`.

## Web app

Each role signs in at the same address and gets its own dashboard and menu. Everyone also has notifications and a profile page.

| Role | Pages |
|---|---|
| Super admin | Organizations, users, audit log, reports |
| Admin | Leads, courses and batches, enrollments, timetable, attendance, exams and results, certificates, fees and payments, reports, users, audit log |
| Trainer | Timetable, attendance, assignments, exams and results, materials |
| Student | Timetable, attendance, assignments, exams and results, materials, certificates, fees |
| Counselor | Leads, courses and batches (view only) |
| Accountant | Fees and payments, finance report |

Anyone can check a certificate at `/verify/<certificate number>` without signing in. Certificate PDFs print this address.

```bash
cd frontend
npm run dev         # http://localhost:5173
npm test            # component and unit tests (Vitest)
npm run lint        # oxlint
npm run build       # type-check and production build into frontend/dist
npm run api:types   # regenerate the API types; the backend must be running
```

The web app calls the API at `http://localhost:8080`. Set `VITE_API_URL` when building to use another address, and add the web app's own address to the backend's `CORS_ALLOWED_ORIGINS`.

Colours, fonts and motion are defined once in `frontend/src/styles/index.css`; pages use the named classes (`bg-canvas`, `text-ink`, `border-line`, `bg-accent`), never raw hex values. Shared components live in `frontend/src/components/ui/`, and the dev server shows them at `/dev/components`.

## Configuration

All settings live in `backend/src/main/resources/application*.properties` and can be overridden with environment variables. `.env.example` lists them.

| Variable | Default | Purpose |
|---|---|---|
| `SPRING_PROFILES_ACTIVE` | `dev` | `dev` (demo data, debug logs) or `prod` |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | local MySQL, `root`/`root` | Database connection |
| `JWT_SECRET` | dev-only value | HMAC key, at least 32 characters. **Required in prod** |
| `JWT_EXPIRATION_MS` / `JWT_REFRESH_DAYS` | `900000` / `7` | Access-token and refresh-token lifetimes |
| `MAX_FAILED_LOGINS` / `LOCKOUT_MINUTES` | `5` / `15` | Login lockout policy |
| `LUMIORA_BOOTSTRAP_ADMIN_PASSWORD` | _(empty)_ | Creates the first SUPER_ADMIN when set |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:3000` | Frontend origins |
| `FRONTEND_URL` | `http://localhost:5173` | Used in password-reset and certificate links |
| `STORAGE_LOCATION` | `./uploads/documents` | Uploaded documents directory |
| `MAIL_ENABLED`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | disabled | SMTP email. When disabled, emails are written to the log |
| `RAZORPAY_ENABLED`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | disabled | Online fee payments |
| `FEE_REMINDER_CRON`, `FEE_REMINDER_DAYS_BEFORE` | `0 0 9 * * *`, `3` | Daily fee reminders |
| `API_DOCS_ENABLED` | `true` (dev), `false` (prod) | Swagger UI and `/v3/api-docs` |

## Roles and access

Every non-super-admin user belongs to one organization and only ever sees that organization's data. Records from another organization return `404`.

| Role | Can do |
|---|---|
| `SUPER_ADMIN` | Everything, across all organizations; manages organizations |
| `ADMIN` | Everything inside their organization (users, academics, finance, reports, audit log) |
| `TRAINER` | Their own batches: attendance, timetable, materials, assignments and grading, exams and results |
| `STUDENT` | Their own profile, enrollments, attendance, fees and receipts, online payment, assignments, results, certificates |
| `COUNSELOR` | Leads assigned to them (create, follow up, convert), courses and batches for conversion |
| `ACCOUNTANT` | Fee accounts, payments, receipts, finance dashboard and reports, payment exports |

## API overview

All endpoints are under `/api` and return the same envelope:

```json
{ "success": true,  "message": "…", "data": { … }, "timestamp": "…" }
{ "success": false, "message": "Validation failed", "errors": { "email": "Invalid email address" }, "timestamp": "…" }
```

List endpoints are paginated (`page`, `size` ≤ 100, `sort=field,desc`) and return `{ content, page, size, totalElements, totalPages, first, last }`. Status codes: `400` validation, `401` not authenticated, `403` role not allowed, `404` not found or outside your organization, `409` conflict (duplicates, capacity, business rules), `423` account locked, `503` payment gateway unavailable.

| Resource | Base path | Highlights |
|---|---|---|
| Auth | `/api/auth` | `login`, `refresh`, `logout`, `me`, `change-password`, `forgot-password`, `reset-password` |
| Organizations | `/api/organizations` | CRUD, `activate`, `current` |
| Users | `/api/users` | search, `activate`, `unlock`, `password`, `send-password-reset` |
| Courses / Batches | `/api/courses`, `/api/batches` | search & filters, activate/deactivate |
| Enrollments | `/api/enrollments` | enroll (creates fee account), status changes, cancel |
| Attendance | `/api/attendance` | `bulk`, `batch/{id}/sheet`, `summary`, search |
| Leads | `/api/leads` | search, `follow-ups`, `stats`, `{id}/convert` |
| Students / Trainers | `/api/students`, `/api/trainers` | `me`, profiles, enrollments, attendance, fees, payments, batches |
| Accountants / Counselors | `/api/accountants`, `/api/counselors` | `me`, finance summary, leads and stats |
| Fees / Payments | `/api/fees`, `/api/payments` | `summary`, overdue filter, record/cancel payments, `{id}/receipt` (PDF) |
| Online payments | `/api/online-payments` | `orders`, `verify`; webhook at `/api/webhooks/razorpay` |
| Timetable, Exams, Results, Assignments, Materials, Documents | `/api/timetable`, `/api/exams`, `/api/results`, `/api/assignments`, `/api/assignment-submissions`, `/api/materials`, `/api/documents` | role-aware CRUD |
| Certificates | `/api/certificates` | issue/revoke, `{id}/pdf`, public `verify/{number}` |
| Notifications | `/api/notifications` | inbox, unread count, read/read-all, broadcast |
| Dashboard | `/api/dashboard` | organization, `finance`, and `me` (any role) |
| Reports | `/api/reports` | overview, finance, attendance, enrollments, leads, `export/{dataset}` (CSV) |
| Audit log | `/api/audit-logs` | filter by actor, action, entity, date |

The full, always-current reference is the Swagger UI.

### Razorpay setup

1. Set `RAZORPAY_ENABLED=true`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`.
2. In the Razorpay dashboard add a webhook to `https://<your-host>/api/webhooks/razorpay` for `payment.captured`, `payment.failed` and `order.paid`, and set `RAZORPAY_WEBHOOK_SECRET` to its secret.
3. Frontend flow: `POST /api/online-payments/orders` → open Razorpay Checkout with the returned `keyId`/`orderId`/`amountInPaise` → send the handler's `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature` to `POST /api/online-payments/verify`.

## Database and migrations

The schema is owned by Flyway (`backend/src/main/resources/db/migration`); Hibernate only validates it (`ddl-auto=validate`).

- `V1__baseline.sql` is the schema the earlier `ddl-auto=update` setup produced.
- `V2__backend_hardening.sql` adds timestamps, auth/session tables, profiles, payment metadata, online payments, new enum values and indexes.

**Upgrading an existing database** created before Flyway: the default configuration has `spring.flyway.baseline-on-migrate=true` with baseline version 1, so the first start records V1 as applied and runs V2 onward. Back up the database first. In `prod` the baseline flag is off; enable it once with `SPRING_FLYWAY_BASELINE_ON_MIGRATE=true` for the upgrade.

Add schema changes as new `V<n>__description.sql` files; never edit an applied migration.

## Testing

```bash
docker compose up -d mysql   # integration tests need MySQL
cd backend
./mvnw verify
```

- Unit tests cover fee calculations, attendance maths, JWT handling, token hashing, password policy, pagination and Razorpay signature verification.
- Integration tests boot the full app against MySQL (Flyway + schema validation) and exercise authentication, lockout and token rotation, organization isolation, enrollment capacity and fee creation, payments and receipts, attendance ownership, lead conversion, and a smoke run over every list, dashboard, report and export endpoint.
- Point tests at another database with `TEST_DB_URL`, `TEST_DB_USERNAME`, `TEST_DB_PASSWORD`.

The web app's tests need neither the backend nor a database: `cd frontend && npm test`. They are not part of CI yet, so run them before pushing.

Backend CI (`.github/workflows/backend-ci.yml`) runs the full suite on a fresh database, verifies that a database created by the old pre-Flyway code upgrades cleanly, and builds the Docker image.

## Deployment

Lumiora has not been deployed yet. The backend image can be built and run like this:

```bash
docker build -t lumiora-backend backend
docker run -p 8080:8080 \
  -e SPRING_PROFILES_ACTIVE=prod \
  -e DB_URL='jdbc:mysql://db-host:3306/lumiora?serverTimezone=UTC' \
  -e DB_USERNAME=lumiora -e DB_PASSWORD=*** \
  -e JWT_SECRET="$(openssl rand -base64 48)" \
  -e CORS_ALLOWED_ORIGINS=https://app.example.com -e FRONTEND_URL=https://app.example.com \
  -v lumiora-uploads:/app/uploads \
  lumiora-backend
```

The web app is static: build it with `VITE_API_URL=https://<your-api-host> npm run build` and serve `frontend/dist`, sending unknown paths to `index.html`.

Production checklist: strong unique `JWT_SECRET` and database credentials from a secret store, HTTPS at the proxy, least-privilege DB user, backups, persistent volume (or object storage) for uploads, SMTP for password resets, Swagger disabled (default in `prod`), and monitoring on `/actuator/health`.

## Project structure

```text
lumiora/
├── backend/
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/lumiora/
│       │   ├── auth/            login, tokens, password flows
│       │   ├── common/          security helpers, mail, PDF, analytics queries, paging, validation
│       │   ├── config/          security, CORS, OpenAPI, async/scheduling
│       │   ├── organization/ user/ student/ trainer/ accountant/ counselor/
│       │   ├── course/ batch/ enrollment/ attendance/ timetable/ material/
│       │   ├── assignment/ exam/ certificate/ document/
│       │   ├── lead/ leadconversion/ fee/ (incl. fee/online for Razorpay)
│       │   ├── notification/ audit/ dashboard/ reports/
│       │   └── exception/ security/ startup/
│       ├── main/resources/      application*.properties, db/migration
│       └── test/                unit and integration tests
├── frontend/
│   └── src/
│       ├── api/                 requests and types per module
│       ├── auth/                session, roles, route guards
│       ├── components/          shared UI and dashboard pieces
│       ├── lib/                 formatting, dates, money, validation
│       ├── pages/               one folder per module, plus role dashboards
│       ├── shell/               menu and page layout
│       └── styles/              colours, fonts, motion
├── docs/                        product, architecture, database, API, development
├── docker-compose.yml
└── .github/workflows/backend-ci.yml
```

Each module follows `controller → service (transactional business rules) → repository`. Controllers are thin; organization scoping and role checks go through `CurrentUserService`.

## Documentation

| Document | Description |
|---|---|
| [Product Requirements](docs/product/product-requirement.md) | Vision, users, MVP goals |
| [System Architecture](docs/architechture/system-architecture.md) | Layers, security model, cross-cutting concerns |
| [Modules](docs/architechture/modules.md) | Module overview |
| [Database Design](docs/database/database-design.md) | Conceptual model |
| [API Standards](docs/api/api-standards.md) | Conventions, envelope, errors, pagination |
| [ADR-001](docs/decisions/ADR-001-project-architecture.md) | Architecture decisions |
| [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) | History and plan |

## License

The repository contains a placeholder `LICENSE` file. Add the intended license text before distributing the project.
