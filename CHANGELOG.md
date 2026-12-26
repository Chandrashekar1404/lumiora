# Changelog

All notable changes to this project are documented here.

## [Unreleased] - web app

### Added
- Web app for all six roles: sign-in and password reset, a dashboard per role, and pages for every module in the roadmap's "Done" list except online payment.
- Public page to check a certificate.
- Search by full name for leads, users and students; search fees and payments by student name, and payments by receipt number.
- Batch dates in timetable replies, so "Today's classes" lists only running batches.

### Changed
- Certificates and receipts use the web app's colours.

### Fixed
- Re-enrolling a student after a cancelled enrollment left their fee cancelled, so they were never charged.
- A fee cancelled by mistake could not be charged again.

## [Unreleased] - backend hardening

### Added
- Refresh tokens with rotation and reuse detection, logout, `/api/auth/me`, change password, forgot/reset password by email, login lockout.
- Pagination, filtering, search and sorting on all list endpoints.
- Student and trainer profiles; counselor module; self-service endpoints for every role.
- Automatic fee account on enrollment and lead conversion; fee updates, overdue tracking, finance summary, daily due/overdue reminders.
- Payment receipt numbers, cancellation reasons, PDF receipts (emailed when SMTP is enabled) and certificate PDFs.
- Razorpay online payments (orders, verification, webhook).
- Bulk attendance, attendance sheet and summaries.
- Lead follow-ups, pipeline statistics, lost reasons.
- Role-specific dashboard (`/api/dashboard/me`), finance trend, CSV exports.
- Notifications on enrollments, payments, fees, absences, exams, results, assignments, certificates and schedule changes.
- Audit log entries for all changes, failed logins and exports.
- Flyway migrations, Swagger UI, CORS, environment-based configuration with `dev`/`prod` profiles.
- Unit and MySQL integration tests, Dockerfile, docker-compose, GitHub Actions CI.

### Changed
- Business logic moved from controllers into transactional services.
- Errors now return accurate status codes (401/403/404/409/423) instead of 500.
- Course fees use `DECIMAL`; course codes are unique per organization.
- Public certificate verification returns a minimal, privacy-safe payload.
- Dashboard and reports aggregate in SQL instead of loading whole tables.

### Fixed
- SUPER_ADMIN course list was always empty; course lookups only searched the first organization.
- Partial updates of users and organizations erased required fields.
- Duplicate phone numbers caused server errors.
- Concurrent enrollments could exceed batch capacity; concurrent payments could overpay.
- Deactivating an organization did not block its users.
- Wrong passwords at login returned 500.

### Removed
- `/api/test/*` and `/api/users/security-test` debug endpoints.
- Committed crash logs and uploaded files.
