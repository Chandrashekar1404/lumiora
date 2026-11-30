# API Standards

## Base path

All endpoints are served under `/api` (for example `/api/students`). Versioning, if introduced, will use a new prefix such as `/api/v2` for breaking changes only.

## Resources and methods

- Plural nouns: `/students`, `/batches`, `/fees`.
- `GET` reads, `POST` creates or triggers an action (`/leads/{id}/convert`), `PUT` performs a **partial** update (fields that are `null`/absent are left unchanged), `DELETE` deactivates or cancels (records are not physically removed except attendance entries).
- State changes that are not plain updates have their own sub-resource: `PUT /users/{id}/activate`, `POST /users/{id}/unlock`.

## Response envelope

Success:

```json
{
  "success": true,
  "message": "Students fetched successfully",
  "data": {},
  "timestamp": "2026-11-30T10:15:30Z"
}
```

Error:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": { "email": "Invalid email address" },
  "timestamp": "2026-11-30T10:15:30Z"
}
```

`errors` is present only for field validation failures. File downloads (PDF receipts and certificates, CSV exports) return the file directly.

## Status codes

| Code | Meaning |
|---|---|
| 200 / 201 | Success / created |
| 400 | Validation failed or malformed request |
| 401 | Missing, invalid or expired access token; wrong credentials |
| 403 | Authenticated but the role may not perform the action, or account/organization inactive |
| 404 | Not found **or outside the caller's organization** (existence is not leaked) |
| 409 | Conflict: duplicate value, capacity full, invalid state transition, overpayment |
| 413 | Upload too large |
| 423 | Account temporarily locked after failed logins |
| 503 | External service (payment gateway) unavailable |

## Pagination, filtering, sorting

List endpoints accept `page` (0-based), `size` (default 20, max 100) and `sort=property[,asc|desc]` (only documented properties are honoured). They return:

```json
{
  "content": [],
  "page": 0,
  "size": 20,
  "totalElements": 135,
  "totalPages": 7,
  "first": true,
  "last": false
}
```

Free-text filtering uses `search`. Dates use ISO-8601 (`2026-11-30`). SUPER_ADMIN may pass `organizationId` to narrow results; other roles are always limited to their own organization.

## Authentication

1. `POST /api/auth/login` returns a short-lived JWT (`token`) and an opaque `refreshToken`.
2. Send `Authorization: Bearer <token>` on every request.
3. When the token expires, `POST /api/auth/refresh` with the refresh token. Refresh tokens rotate on every use; reusing an old one revokes all sessions of the user.
4. `POST /api/auth/logout` revokes a refresh token (or all with `allDevices: true`).

Changing or resetting a password invalidates all existing tokens.

## Naming

- JSON fields: camelCase. Database: snake_case.
- Enums are sent as upper-case strings (`"PARTIALLY_PAID"`).
- Money is a decimal number with two fractional digits.
