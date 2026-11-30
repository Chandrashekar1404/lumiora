# Lumiora

**An AI-native Education Operating System for managing the operational lifecycle of educational institutions.**

Lumiora is being developed as a unified platform for training institutes, colleges, schools and coaching centres. Its goal is to bring admissions, users, academics, attendance, finance, communication and institutional reporting into one system instead of relying on disconnected tools.

> **Project status:** Active development. The current repository contains a Java Spring Boot backend. A frontend application and the AI intelligence layer are not present in this repository yet.

---

## Table of contents

- [Overview](#overview)
- [Current implementation](#current-implementation)
- [Technology stack](#technology-stack)
- [Backend architecture](#backend-architecture)
- [Repository structure](#repository-structure)
- [User roles and security](#user-roles-and-security)
- [API overview](#api-overview)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Database](#database)
- [Documentation](#documentation)
- [Development notes](#development-notes)
- [Roadmap](#roadmap)

## Overview

Educational institutions often manage enquiries, student records, batches, trainers, attendance, assignments and fee collection through separate applications or spreadsheets. This can lead to duplicated data, manual work and limited visibility.

Lumiora aims to provide a centralized, role-aware system with organization-level data separation and a foundation for future automation and AI-assisted insights.

### Intended user groups

- Training institutes and coaching centres
- Colleges and universities
- Schools and other education providers

## Current implementation

The backend source currently includes the following domain areas and REST controllers:

| Area | Backend capability represented in the codebase |
|---|---|
| Authentication | Login endpoint, JWT service and request authentication filter |
| User management | User administration and role-aware access |
| Organizations | Organization management |
| Leads | Enquiry/lead management and lead conversion |
| Students | Student profiles and related academic information |
| Trainers | Trainer management |
| Accountants | Accountant management |
| Courses | Course creation and management |
| Batches | Batch management |
| Enrollments | Student-to-batch enrollment |
| Attendance | Attendance records and status |
| Assignments | Assignment creation and submissions |
| Examinations | Exams and exam results |
| Fees and payments | Fee accounts and payment records |
| Timetable | Timetable entries |
| Learning materials | Study material management |
| Documents | Document metadata and local document storage |
| Certificates | Certificate records and status |
| Notifications | Notification management |
| Dashboard and reports | Dashboard, finance summary and reporting endpoints |
| Audit | Audit log records |

These are code-level module indicators, not a claim that every workflow has been fully tested or is production-ready. See the [Roadmap](#roadmap) for the broader product direction.

## Technology stack

| Layer | Technology |
|---|---|
| Language | Java 21 |
| Backend framework | Spring Boot 4.1.0 |
| Web/API | Spring MVC |
| Persistence | Spring Data JPA / Hibernate |
| Database | MySQL |
| Authentication | Spring Security, JWT (JJWT 0.13.0) |
| Validation | Jakarta Bean Validation / Spring Boot Validation |
| Boilerplate reduction | Lombok |
| Monitoring support | Spring Boot Actuator |
| Build | Maven (Maven Wrapper included) |
| File storage | Local filesystem for uploaded documents |

There is currently no frontend package manifest or frontend source directory in the repository. React, Vite and Tailwind CSS are part of the earlier product direction, not the current checked-in implementation.

## Backend architecture

The backend follows a domain-oriented, layered Spring Boot structure. Most business modules separate their web controller, DTOs, entity, repository and service responsibilities.

Typical request flow:

```text
Client
  |
  v
REST Controller
  |
  v
Service / Business Logic
  |
  v
Spring Data JPA Repository
  |
  v
MySQL Database
```

Authentication requests are handled by the authentication service. Protected requests pass through the JWT authentication filter and Spring Security authorization rules.

### Design characteristics

- REST endpoints organized around business resources.
- DTOs used for request and response data.
- JPA entities mapped to relational data.
- Service and repository layers separate business logic from persistence.
- Validation annotations are used on request objects.
- Shared response and base-entity classes provide common infrastructure.
- Roles are stored in the database and initialized at application startup when missing.
- Organization-aware checks are implemented in parts of the business layer.

## Repository structure

The current repository is backend-first:

```text
lumiora/
├── backend/
│   ├── .mvn/
│   ├── mvnw
│   ├── mvnw.cmd
│   ├── pom.xml
│   └── src/
│       ├── main/
│       │   ├── java/com/lumiora/
│       │   │   ├── accountant/
│       │   │   ├── assignment/
│       │   │   ├── attendance/
│       │   │   ├── audit/
│       │   │   ├── auth/
│       │   │   ├── batch/
│       │   │   ├── certificate/
│       │   │   ├── course/
│       │   │   ├── dashboard/
│       │   │   ├── document/
│       │   │   ├── enrollment/
│       │   │   ├── exam/
│       │   │   ├── fee/
│       │   │   ├── lead/
│       │   │   ├── leadconversion/
│       │   │   ├── material/
│       │   │   ├── notification/
│       │   │   ├── organization/
│       │   │   ├── reports/
│       │   │   ├── security/
│       │   │   ├── startup/
│       │   │   ├── student/
│       │   │   ├── timetable/
│       │   │   ├── trainer/
│       │   │   ├── user/
│       │   │   ├── config/
│       │   │   ├── common/
│       │   │   └── ...
│       │   └── resources/
│       │       └── application.properties
│       └── test/
├── docs/
│   ├── api/
│   ├── architechture/
│   ├── database/
│   ├── decisions/
│   ├── development/
│   └── product/
├── README.md
├── ROADMAP.md
├── CHANGELOG.md
├── CONTRIBUTING.md
└── LICENSE
```

## User roles and security

The backend defines these application roles:

- `SUPER_ADMIN`
- `ADMIN`
- `TRAINER`
- `STUDENT`
- `COUNSELOR`
- `ACCOUNTANT`

The current security implementation uses:

- Spring Security with stateless session management.
- JWT bearer-token authentication.
- A custom JWT authentication filter.
- Password encoding through Spring Security's password encoder.
- Role-based endpoint authorization.
- Organization-aware access checks in selected modules.

The role initializer creates the standard roles when they do not already exist.

**Security note:** The checked-in development configuration contains a fallback JWT secret and local database defaults. Replace these before using the application outside a local development environment. Never commit real credentials or production secrets.

## API overview

The controllers currently expose resource groups under paths such as:

| Resource | Base path |
|---|---|
| Authentication | `/api/auth` |
| Users | `/api/users` |
| Organizations | `/api/organizations` |
| Leads | `/api/leads` |
| Students | `/api/students` |
| Trainers | `/api/trainers` |
| Courses | `/api/courses` |
| Batches | `/api/batches` |
| Enrollments | `/api/enrollments` |
| Attendance | `/api/attendance` |
| Assignments | `/api/assignments` |
| Exams | `/api/exams` |
| Fees | `/api/fees` |
| Payments | `/api/payments` |
| Timetable | `/api/timetable` |
| Materials | `/api/materials` |
| Notifications | `/api/notifications` |
| Dashboard | `/api/dashboard` |
| Reports | `/api/reports` |

The implemented login endpoint is `POST /api/auth/login`. Protected endpoints require the JWT bearer token according to the configured security rules. Check each controller for its supported HTTP methods, request DTOs, response structure and role restrictions.

> The API standards document describes a planned `/api/v1` convention, but the current controllers use `/api/...` paths. The examples above follow the controller mappings.

## Getting started

### Prerequisites

- Java Development Kit (JDK) 21
- MySQL Server
- Git
- Windows PowerShell, Command Prompt, macOS Terminal or Linux shell

### 1. Clone the repository

```bash
git clone https://github.com/Chandrashekar1404/lumiora.git
cd lumiora
```

### 2. Create the database

Start MySQL and create the application database:

```sql
CREATE DATABASE lumiora;
```

### 3. Configure the backend

Open:

`backend/src/main/resources/application.properties`

Set the datasource username and password for your local MySQL instance. Also provide the bootstrap administrator password using the environment variable described below.

### 4. Run the backend

From the repository root:

**Windows**

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

**macOS / Linux**

```bash
cd backend
chmod +x ./mvnw
./mvnw spring-boot:run
```

The application is configured to start on:

`http://localhost:8080`

### 5. Build and run tests

From the `backend` directory:

```bash
# Compile and package
./mvnw clean package

# Run tests
./mvnw test
```

On Windows, use `mvnw.cmd` instead of `./mvnw`.

A successful build does not replace integration testing against a configured MySQL database.

## Configuration

The current `application.properties` includes local defaults. Configure these values for your own environment:

| Setting | Purpose |
|---|---|
| `spring.datasource.url` | MySQL JDBC connection URL |
| `spring.datasource.username` | MySQL username |
| `spring.datasource.password` | MySQL password |
| `LUMIORA_BOOTSTRAP_ADMIN_PASSWORD` | Password supplied to the bootstrap administrator configuration |
| `lumiora.jwt.secret` | JWT signing secret; replace the development fallback |
| `lumiora.jwt.expiration` | JWT validity duration in milliseconds |
| `lumiora.storage.location` | Local directory used for uploaded documents |

For local development, set the bootstrap password in your shell before starting the application:

**PowerShell**

```powershell
$env:LUMIORA_BOOTSTRAP_ADMIN_PASSWORD = "Use-A-Strong-Local-Password"
```

**macOS / Linux**

```bash
export LUMIORA_BOOTSTRAP_ADMIN_PASSWORD="Use-A-Strong-Local-Password"
```

The current configuration also defines a development student bootstrap account. Do not reuse development credentials in shared or production environments.

### Production configuration checklist

- Move database credentials and JWT secrets out of source-controlled properties.
- Use a long, randomly generated JWT signing secret and rotate exposed development secrets.
- Set strong, unique bootstrap credentials.
- Restrict database network access and use a least-privilege database account.
- Store uploaded documents in durable, access-controlled storage.
- Configure HTTPS, CORS, logging, backups and monitoring before deployment.
- Review Actuator exposure and security rules for the deployment environment.

## Database

Lumiora uses MySQL with Spring Data JPA/Hibernate. The application configuration currently sets:

- Database: `lumiora`
- Hibernate schema mode: `update` (development convenience; use controlled migrations for production)
- SQL logging: enabled
- Open Session in View: disabled

The database design documentation describes the intended relational domain, including organizations, users, roles, permissions, students, trainers, courses, batches, enrollments, attendance, assignments, examinations, fees, payments, notifications, AI insights and audit logs.

See [Database Design](docs/database/database-design.md) for the conceptual model. The conceptual design may include future entities that are not all implemented in the current backend.

## Documentation

| Document | Description |
|---|---|
| [Product Requirements](docs/product/product-requirement.md) | Product vision, target users and MVP goals |
| [Module Overview](docs/architechture/modules.md) | Planned education-management modules |
| [Database Design](docs/database/database-design.md) | Relational data model and core entities |
| [API Standards](docs/api/api-standards.md) | API conventions and response format |
| [Roadmap](ROADMAP.md) | Sprint-level product plan |

## Development notes

- The project is actively evolving; endpoint contracts and module coverage may change.
- The repository currently contains a backend implementation, not a complete deployable full-stack UI.
- The current test source tree is minimal. Add unit and integration tests for authentication, role restrictions, organization boundaries and business workflows as modules mature.
- Uploaded documents are configured for local filesystem storage. A production deployment needs persistent storage and an access-control review.
- The root repository currently includes JVM crash/replay log files. These are diagnostic artifacts and should generally be removed from version control and ignored.

## Roadmap

The broader product roadmap includes:

- [x] Product foundation and initial documentation
- [x] Backend project initialization and domain-oriented package structure
- [x] Initial authentication and JWT security foundation
- [x] Initial implementation across multiple education-management API modules
- [ ] Complete and verify all module workflows and authorization rules
- [ ] Build the web frontend and connect it to the backend APIs
- [ ] Expand automated unit, integration and end-to-end tests
- [ ] Add the AI intelligence layer and institution-focused insights
- [ ] Production deployment, monitoring and operational hardening

The checklist reflects the repository's current direction and code structure, not a certification that the application is production-ready.

---

## License

The repository currently contains a placeholder `LICENSE` file. Add the intended license text before distributing the project as open source.

---

<div align="center">

**Lumiora — Bringing educational operations into one intelligent platform.**

Built with Java, Spring Boot and MySQL.

</div>
