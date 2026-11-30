# Lumiora

**Multi-tenant Institute Management Platform**

Lumiora is an institute-management backend built with Java and Spring Boot. It provides a centralized API for managing organizations, users, students, courses, batches, enrollments, attendance, fees, payments, and day-to-day academic operations.

The application is designed around role-based access control and organization-level data isolation so that multiple institutes can use the same platform while keeping their records separated.

> **Project status:** Active development. This repository branch contains the Spring Boot backend. Features and integrations are documented below only where they are represented in the current codebase; frontend, AI integrations, and cloud deployment should be treated as future work unless separately implemented.

---

## Contents

- [Core capabilities](#core-capabilities)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Backend modules](#backend-modules)
- [Roles and access control](#roles-and-access-control)
- [Multi-tenancy and data isolation](#multi-tenancy-and-data-isolation)
- [API overview](#api-overview)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Running the application](#running-the-application)
- [Testing](#testing)
- [Development notes](#development-notes)
- [Roadmap](#roadmap)

---

## Core capabilities

- Organization-aware institute management.
- JWT-based authentication.
- Database-driven role management.
- User creation, retrieval, updating, and deactivation.
- Student, trainer, and staff management.
- Course, batch, and enrollment management.
- Attendance recording and retrieval.
- Fee-account management and payment tracking.
- Payment cancellation with balance reversal and retained payment history.
- Leads and admission pipeline management.
- Timetable, exams, results, assignments, and submissions.
- Certificates and certificate verification.
- Learning materials and document uploads.
- User notifications and broadcast notifications.
- Dashboard and finance dashboard APIs.
- Audit-log functionality.

The exact level of completion can vary by module. Refer to the corresponding controller, service, and repository packages for the current implementation.

## Technology stack

| Area | Technology |
|---|---|
| Language | Java 21 |
| Backend framework | Spring Boot 4.1.0 |
| Web layer | Spring MVC |
| Security | Spring Security |
| Authentication | JWT (JJWT 0.13.0) |
| Persistence | Spring Data JPA / Hibernate |
| Database | MySQL |
| Validation | Jakarta Bean Validation |
| Boilerplate reduction | Lombok |
| Monitoring | Spring Boot Actuator |
| Build tool | Maven |

### Main backend dependencies

- `spring-boot-starter-webmvc`
- `spring-boot-starter-data-jpa`
- `spring-boot-starter-security`
- `spring-boot-starter-validation`
- `spring-boot-starter-actuator`
- MySQL Connector/J
- JJWT API, implementation, and Jackson integration
- Lombok

---

## Architecture

Lumiora follows a layered Spring Boot architecture:

```text
Client (Postman / Web or Mobile Client)
                  |
                  v
          REST Controllers
                  |
                  v
           Service Layer
       (Business Rules / Logic)
                  |
                  v
          Repository Layer
             (Spring Data JPA)
                  |
                  v
               MySQL
```

Cross-cutting components include:

- **Security:** JWT authentication and route-level role authorization.
- **DTOs:** Request and response objects separate API contracts from persistence entities.
- **Validation:** Request validation using Jakarta Validation.
- **Persistence:** JPA entities and repositories.
- **Shared response format:** `ApiResponse` is used by several API modules.
- **Organization scoping:** Organization-owned records are accessed with tenant-aware checks in the relevant services/controllers.

### Package layout

The backend source is organized by business domain. The main package groups include:

```text
backend/
└── src/
    └── main/
        ├── java/com/lumiora/
        │   ├── auth/
        │   ├── attendance/
        │   ├── assignment/
        │   ├── batch/
        │   ├── certificate/
        │   ├── config/
        │   ├── course/
        │   ├── dashboard/
        │   ├── document/
        │   ├── enrollment/
        │   ├── entity/
        │   ├── exam/
        │   ├── fee/
        │   ├── lead/
        │   ├── material/
        │   ├── notification/
        │   ├── organization/
        │   ├── security/
        │   ├── student/
        │   ├── timetable/
        │   ├── trainer/
        │   ├── user/
        │   └── ...
        └── resources/
            └── application.properties
```

Individual domain packages generally separate controllers, DTOs, entities, repositories, and services where applicable.

---

## Backend modules

| Module | Responsibility | API base path |
|---|---|---|
| Authentication | Login and JWT authentication | `/api/auth` |
| Users and roles | User administration and role assignment | `/api/users` |
| Organizations | Institute/tenant administration | `/api/organizations` |
| Students | Student-related operations | `/api/students` |
| Trainers | Trainer-related operations | `/api/trainers` |
| Accountants | Accountant-related operations | `/api/accountants` |
| Courses | Course management | `/api/courses` |
| Batches | Batch management and trainer assignment | `/api/batches` |
| Enrollments | Student-to-batch enrollment | `/api/enrollments` |
| Attendance | Batch and student attendance | `/api/attendance` |
| Leads | Lead and admission pipeline | `/api/leads` |
| Fees | Fee accounts and balances | `/api/fees` |
| Payments | Payment records and cancellation | `/api/payments` |
| Dashboard | Institute and finance summaries | `/api/dashboard` |
| Timetable | Timetable management | `/api/timetable` |
| Exams and results | Exam and result operations | `/api/exams`, `/api/results` |
| Assignments | Assignment management | `/api/assignments` |
| Assignment submissions | Student submissions and grading | `/api/assignment-submissions` |
| Certificates | Certificate issue, update, revoke, and verification | `/api/certificates` |
| Materials | Learning material management | `/api/materials` |
| Documents | Document upload, retrieval, and download | `/api/documents` |
| Notifications | Personal and broadcast notifications | `/api/notifications` |
| Audit logs | Audit-event access | `/api/audit-logs` |

### Selected implemented workflows

**Authentication and users**
- Login endpoint issues an authentication response containing JWT information.
- User APIs support creation, listing, retrieval, update, and deactivation.
- Password values are not intended to be exposed in user response DTOs.
- Default roles are initialized from the database at application startup.

**Academic operations**
- Courses can be organized into batches.
- Batches can be associated with trainers.
- Students can be enrolled into batches.
- Attendance records connect a student, batch, organization, date, and attendance status.
- Attendance statuses include `PRESENT`, `ABSENT`, `LATE`, and `HALF_DAY`.

**Finance**
- Fee accounts track payable amounts and outstanding balances.
- Payments are associated with fee accounts.
- Payment cancellation reverses the corresponding paid amount rather than simply removing the financial effect.
- Payment history retains cancelled payment records.

**Learning operations**
- Timetables, exams, results, assignments, submissions, and certificates have dedicated API areas.
- Materials can be retrieved by relevant learning context, including batch or course.
- Documents support upload, metadata retrieval, download, and deactivation.
- Notifications support individual delivery, broadcast, read status, and unread counts.

---

## Roles and access control

The application uses database-driven roles. The role names used by the current security configuration include:

- `SUPER_ADMIN`
- `ADMIN`
- `TRAINER`
- `STUDENT`
- `COUNSELOR`
- `ACCOUNTANT`

Route authorization is configured in `SecurityConfig`. Examples of the current access policy include:

| API area | Allowed roles (route-level) |
|---|---|
| User management | SUPER_ADMIN, ADMIN |
| Organization management | SUPER_ADMIN |
| Courses and batches | SUPER_ADMIN, ADMIN |
| Attendance | SUPER_ADMIN, ADMIN, TRAINER |
| Enrollments | SUPER_ADMIN, ADMIN |
| Fees and payments | SUPER_ADMIN, ADMIN, ACCOUNTANT |
| Leads | SUPER_ADMIN, ADMIN, COUNSELOR |
| Finance dashboard | SUPER_ADMIN, ADMIN, ACCOUNTANT |
| General dashboard | SUPER_ADMIN, ADMIN |

Some other API areas permit authenticated users at the route level and apply additional ownership or role checks in the service/controller. Route-level authorization is not a substitute for record-level authorization.

---

## Multi-tenancy and data isolation

Lumiora is designed to serve multiple institutes from a shared application.

- Organization-owned records are associated with an organization.
- An institute administrator should operate only on records belonging to that administrator's organization.
- A super administrator has cross-organization administrative access where explicitly supported.
- Related records are validated to ensure that they belong to the same organization.
- Organization scoping must be enforced for both collection endpoints and individual record operations.

When adding a new module, apply tenant checks consistently to list, detail, create, update, and delete operations. Never rely only on a client-supplied `organizationId` as proof of access.

---

## API overview

The backend exposes REST APIs under the `/api` prefix.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/login` | Authenticate a user |
| POST | `/api/users` | Create a user |
| GET | `/api/users` | List users visible to the caller |
| GET | `/api/users/{id}` | Retrieve a user |
| PUT | `/api/users/{id}` | Update a user |
| DELETE | `/api/users/{id}` | Deactivate a user |
| POST | `/api/attendance` | Record attendance |
| GET | `/api/attendance` | Retrieve attendance records |
| GET | `/api/dashboard` | Retrieve dashboard summary |
| GET | `/api/dashboard/finance` | Retrieve finance summary |
| GET | `/api/notifications` | Retrieve the caller's notifications |
| GET | `/api/notifications/unread-count` | Retrieve unread notification count |

The table above is a quick orientation, not an exhaustive API specification. Check each controller for supported filters, request fields, response fields, and exact HTTP methods.

### Authentication

1. Send login credentials to `POST /api/auth/login`.
2. Read the JWT from the login response.
3. Send the token with protected requests:

```http
Authorization: Bearer <JWT_TOKEN>
```

Do not commit real tokens, passwords, or production secrets to the repository.

---

## Getting started

### Prerequisites

Install the following:

- Java Development Kit (JDK) 21
- MySQL 8.x
- Git
- Maven, or use the Maven Wrapper if it is present in the checkout
- An API client such as Postman

### 1. Clone the repository

```bash
git clone https://github.com/Chandrashekar1404/lumiora.git
cd lumiora
```

### 2. Create the database

Log in to MySQL and create the application database:

```sql
CREATE DATABASE lumiora;
```

### 3. Configure the backend

Open:

```text
backend/src/main/resources/application.properties
```

Configure the datasource, JWT settings, and bootstrap credentials for your local environment. See [Configuration](#configuration).

### 4. Run the backend

From the repository root:

```bash
cd backend
```

If the Maven Wrapper is available:

**Windows PowerShell**
```powershell
.\mvnw.cmd spring-boot:run
```

**macOS / Linux**
```bash
./mvnw spring-boot:run
```

Alternatively, with Maven installed:

```bash
mvn spring-boot:run
```

The configured server port is **8080**. The API base URL is:

```text
http://localhost:8080/api
```

---

## Configuration

The application uses Spring Boot properties. The following settings are important:

| Property | Purpose |
|---|---|
| `server.port` | HTTP server port (currently 8080) |
| `spring.datasource.url` | MySQL JDBC URL |
| `spring.datasource.username` | MySQL username |
| `spring.datasource.password` | MySQL password |
| `spring.jpa.hibernate.ddl-auto` | Hibernate schema management |
| `lumiora.jwt.secret` | JWT signing secret |
| `lumiora.jwt.expiration` | JWT lifetime in milliseconds |
| `lumiora.bootstrap.admin.password` | Bootstrap super-admin password |
| `lumiora.bootstrap.student.password` | Optional development student bootstrap password |
| `lumiora.storage.location` | Local document storage directory |
| `spring.servlet.multipart.max-file-size` | Maximum uploaded file size |
| `spring.servlet.multipart.max-request-size` | Maximum multipart request size |

### Environment and secret management

Use environment-specific configuration for credentials and secrets. Do not use sample or development values in a deployed environment.

At minimum:

- Set a strong, unique MySQL password.
- Set a long, randomly generated JWT signing secret.
- Supply the bootstrap administrator password through the configured environment variable.
- Avoid committing real credentials or tokens.
- Review file-storage permissions and upload limits before deployment.
- Use a production-appropriate schema migration strategy rather than relying on automatic schema updates.

The current configuration uses local-development defaults in places. Review `application.properties` before running the application outside a trusted development environment.

---

## Testing

The Maven project includes Spring Boot test dependencies for persistence, security, validation, and web-layer testing.

Run the test suite from the `backend` directory:

```bash
mvn test
```

Or, if the Maven Wrapper is available:

**Windows PowerShell**
```powershell
.\mvnw.cmd test
```

**macOS / Linux**
```bash
./mvnw test
```

For multi-tenant and role-protected APIs, tests should cover:

- Access within the caller's organization.
- Attempts to access another organization's records.
- Super-administrator cross-organization operations where permitted.
- Role restrictions for each endpoint.
- Invalid relationships between students, batches, enrollments, and organizations.
- Duplicate attendance and payment operations.
- Payment cancellation and balance consistency.

---

## Development notes

- Keep business rules in the service layer rather than duplicating them across controllers.
- Use request and response DTOs for API boundaries.
- Validate request payloads with Jakarta Validation.
- Apply organization scoping to every relevant read and write path.
- Use database constraints for important uniqueness and integrity rules.
- Keep financial operations transactional and preserve a reliable payment history.
- Do not expose passwords, JWT secrets, or other sensitive values in API responses or logs.
- Add tests when introducing or changing business rules.
- Work on feature branches and use pull requests for integration.

---

## Roadmap

The following are suggested areas for continued development, not claims that the work is already complete:

- [ ] Complete automated integration tests across all modules.
- [ ] Finish a consistent global exception and error-response strategy.
- [ ] Review tenant isolation and record-level authorization across every endpoint.
- [ ] Add attendance correction history and stronger audit coverage.
- [ ] Add database migrations for controlled schema evolution.
- [ ] Externalize all secrets and environment-specific configuration.
- [ ] Publish complete API documentation (for example, OpenAPI).
- [ ] Build or integrate the frontend application.
- [ ] Add AI-assisted workflows after defining and implementing the required integrations.
- [ ] Prepare containerization, CI/CD, and production deployment.

---

## License

No license file or public license terms are specified in this project documentation yet. All rights remain with the repository owner unless a license is added.

---

<div align="center">

**Lumiora — Institute operations, connected.**

Built with Java, Spring Boot, Spring Security, and MySQL.

</div>
