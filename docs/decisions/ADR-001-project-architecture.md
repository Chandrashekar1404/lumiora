# ADR-001: Backend architecture

- **Status:** Accepted
- **Date:** 2026-11-30

## Context

Lumiora must serve several institutions from one deployment, enforce strict data separation between them, and support six roles with different views of the same data. The team is small and the product is pre-release, so operational simplicity matters more than independent scaling of parts.

## Decisions

1. **Modular monolith on Spring Boot.** One deployable, packages per business domain (`course`, `batch`, `fee`, …), each with controller/service/repository layers. Services may depend on other modules' services or repositories; controllers may not reach repositories.
2. **Shared-schema multi-tenancy.** One MySQL schema with `organization_id` on business tables, enforced centrally through `CurrentUserService` rather than per-query hand-written checks.
3. **Stateless JWT access tokens plus database refresh tokens.** Short-lived JWTs keep request handling stateless; refresh tokens in the database allow logout, revocation on password change and reuse detection.
4. **Flyway owns the schema.** `ddl-auto=update` is replaced by versioned migrations; Hibernate validates the mapping at startup.
5. **Pessimistic row locks for money and capacity.** Fee accounts and batches are locked during payments and enrollments; contention is low and correctness is critical.
6. **Uniform API contract.** One response envelope, partial-update semantics for `PUT`, 404 for out-of-scope records, paginated lists.
7. **Integrations behind small adapters.** SMTP via Spring Mail (log-only when disabled), Razorpay via a minimal REST client with HMAC verification, PDFs via OpenPDF.

## Consequences

- Simple to run and test (one service + MySQL); integration tests exercise the real stack.
- Tenant isolation depends on services using `CurrentUserService`; new modules must follow the pattern (covered by integration tests).
- Splitting a module into a separate service later requires replacing direct service calls with APIs or events.
