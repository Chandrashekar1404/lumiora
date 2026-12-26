# System Architecture

## Overview

Lumiora's backend is a single Spring Boot application (modular monolith) backed by MySQL. Each business area is a package with its own controller, service, repository, DTOs and entities. The React web app in `frontend/` uses its REST API; a future AI layer will too.

```text
Client (web / mobile / integrations)
        │  HTTPS, JSON, Bearer JWT
        ▼
Security filter chain ── JwtAuthenticationFilter, CORS, URL role rules, JSON 401/403
        │
        ▼
Controllers (thin) ── validation, paging parameters, response envelope
        │
        ▼
Services (@Transactional) ── business rules, CurrentUserService scoping,
        │                       audit logging, notifications
        ▼
Spring Data JPA repositories ── JPQL search/aggregate queries, row locks
        │
        ▼
MySQL (schema managed by Flyway)
```

Side channels: SMTP (async email), Razorpay (orders, payment lookup, webhooks), local file storage for uploaded documents, scheduled jobs (fee reminders, token cleanup).

## Multi-organization isolation

- Every business table carries `organization_id`.
- `CurrentUserService` resolves the caller and their organization from the authenticated principal.
- Reads use `readScope()`: all organizations for SUPER_ADMIN, the caller's own otherwise.
- Writes use `resolveOrganizationForWrite()`; SUPER_ADMIN must name the organization, other roles cannot target another one.
- Single-record access uses `assertInScope()`, which answers 404 for foreign records so existence is not leaked.
- Ownership rules on top: trainers only reach their own batches, counselors their own leads, students their own records.

## Security

- Passwords: BCrypt; policy requires 8+ characters with a letter and a digit.
- Access tokens: HS256 JWT, 15 minutes, carry user id, role and organization.
- Refresh tokens: random 48-byte values, stored as SHA-256 hashes, rotated on use, reuse detection revokes all sessions.
- Lockout after a configurable number of failed logins.
- Tokens issued before a password change, and tokens of deactivated users or organizations, are rejected.
- Method security is enabled; URL rules are the first gate and services enforce record-level rules.

## Consistency and concurrency

- Services are transactional; controllers never touch repositories.
- Enrollment locks the batch row before checking capacity.
- Payment recording and cancellation lock the fee account row (then the payment row) to prevent overpayment and double cancellation.
- Online payments are idempotent on the Razorpay payment id.

## Cross-cutting concerns

| Concern | Implementation |
|---|---|
| Errors | `GlobalExceptionHandler` + `ApiException` hierarchy → consistent JSON and status codes |
| Audit | `AuditService.log(...)` from every create/update/status change; failed logins and exports included |
| Notifications | `NotificationPublisher` creates in-app notifications (optionally email) on business events |
| Reporting | `AnalyticsQueries` computes counts and sums in SQL |
| Documents | `PdfService` (OpenPDF) for receipts and certificates |
| API docs | springdoc-openapi, Swagger UI at `/swagger-ui.html` |
| Migrations | Flyway; Hibernate validates the schema at startup |
