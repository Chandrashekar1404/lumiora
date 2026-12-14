# Lumiora web frontend: foundation design

Date: 2026-12-14 · Status: approved

## Intent

The backend is complete (176 endpoints, six roles). The next deliverable is the web
frontend for all six roles: Super Admin, Admin, Trainer, Student, Counselor, Accountant.
The visual direction is settled in the Figma prototype "Lumiora — UI Direction A"
(style tile, components, Login, Admin dashboard). Every page must follow the same
design rules. Work proceeds step by step.

## Goals

- One frontend app that serves every role, with a role-specific menu and dashboard.
- A shared set of design tokens and components so every page looks the same
  without per-page styling decisions.
- Reliable sign-in that survives page reloads and works with the backend's
  rotating refresh tokens.
- Desktop-first, usable on a phone (students check fees and attendance on phones).

## Non-goals (for now)

- Changing the backend's auth model (for example moving refresh tokens to cookies).
- Designing every screen in Figma first. Only Login and Admin dashboard are designed;
  other screens are built straight in code from the style tile.
- Dark mode, internationalisation.

## Anti-goals

- Pages that drift from the style tile: off-palette colours, filled badges, spring
  motion, per-page one-off components.
- Two refresh calls racing: the backend treats reuse of a rotated refresh token as
  theft and revokes every session of that user.

## Design rules (from the approved Figma style tile)

| Token | Value | Use |
|---|---|---|
| `canvas` | `#F5F5F5` | page background, every page |
| `surface` | `#FFFFFF` | cards, panels, inputs |
| `ink` | `#252525` | primary text |
| `ink-muted` | `#666666` | secondary text |
| `line` | `#D1D1D1` | borders, hairlines |
| `accent` | `#C8431F` | buttons, links, focus |
| `accent-bright` | `#FB542B` | the one highlighted series in a chart, nothing else |
| `success` | `#1E9E6A` | status dot |
| `warning` | `#B7790C` | status dot |
| `danger` | `#D9443A` | status dot, destructive actions |

- No off-white anywhere.
- Type: Inter, headings at Medium weight; JetBrains Mono for record numbers
  (receipts, certificates, enrollment codes).
- Badges: no fill; 1px `line` border, small radius, `ink` text, coloured status dot.
- Tables: sentence-case headers.
- Pages open with a page title, not a greeting.
- Charts: one accent per chart.
- Motion: `cubic-bezier(0.22, 1, 0.36, 1)` ease-out, no springs.
- The floating tilted cards on the Login screen stay.

## Backend facts the frontend depends on

- Base path `/api/...`. Every response uses the envelope
  `{ success, message, data?, errors?, timestamp }`.
- `POST /api/auth/login` `{ email, password }` returns
  `{ token, refreshToken, tokenType, expiresIn, email, role, user }`.
- `POST /api/auth/refresh` `{ refreshToken }` returns the same shape; the refresh
  token rotates on every use, and reuse of an old one revokes all sessions.
- `POST /api/auth/logout`, `GET /api/auth/me`.
- Role names: `SUPER_ADMIN`, `ADMIN`, `TRAINER`, `STUDENT`, `COUNSELOR`, `ACCOUNTANT`.
- OpenAPI JSON at `/v3/api-docs` (enabled in dev).
- CORS already allows `http://localhost:5173`; `FRONTEND_URL` defaults to it.

## Approaches considered

1. **Vite + React SPA in `frontend/` (chosen).** Matches the roadmap, the CORS and
   `FRONTEND_URL` defaults, and the backend being a pure JSON API. Simple to deploy as
   static files.
2. Next.js. Adds a server layer the app does not need; the backend already does
   auth and data. Rejected.
3. A separate repository. Splits a project that is versioned and documented as one.
   Rejected.

## Decisions

- **Location:** `frontend/` at the repository root, next to `backend/`.
- **Stack:** React, Vite, TypeScript, Tailwind CSS (tokens above as theme colours),
  React Router, TanStack Query.
- **API types:** generated from the backend's OpenAPI spec (`openapi-typescript`),
  checked in, regenerated with an npm script.
- **Tokens:** access token in memory; refresh token in `localStorage`
  (decided by Claude; an httpOnly cookie is safer but needs backend changes).
  A single in-flight refresh promise is shared by every request that gets a 401,
  so only one refresh call is ever made at a time.
- **Routing:** role-guarded routes; after login each role lands on its own dashboard.
- **Layout:** one app shell (sidebar, top bar, page title area) whose menu is driven
  by the role.
- **Shared components:** Button, Badge, Card, Input, Table, Stat tile, Empty state,
  built once from the Figma components.
- **Tests:** Vitest + Testing Library for components and the auth/refresh logic.

## Steps

1. Project setup, design tokens, shared components.
2. Login, session persistence and refresh, role-based routing.
3. App shell and the Admin dashboard matching Figma.
4. Other roles' dashboards, then module pages one at a time.

Each step gets its own plan.

## Left to the builder

Folder structure inside `frontend/src`, icon set (Lucide unless the Figma file
uses another), exact component APIs, lint/format configuration.
