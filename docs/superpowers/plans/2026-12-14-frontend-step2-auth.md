# Frontend step 2: login, session, role routing — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Users sign in, stay signed in across reloads, are sent to their role's home page, and can reset a forgotten password — with exactly one refresh call in flight at any time.

**Architecture:** A small `fetch` wrapper (`src/api/client.ts`) unwraps the backend envelope, attaches the access token and, on a 401, waits on one shared refresh promise before retrying once. Tokens live in `src/auth/tokens.ts` (access in memory, refresh in localStorage). `AuthProvider` restores the session on load, exposes `login`/`logout`, and React Router guards (`RequireAuth`, `RequireRole`) protect routes. Role home pages are placeholders until step 3 builds the shell.

**Tech Stack:** React Router (`react-router` v7, data-free `BrowserRouter` mode), TanStack Query (`@tanstack/react-query`, provider only in this step), existing Vitest + Testing Library. No HTTP library: native `fetch`.

**Spec:** `docs/superpowers/specs/2026-12-14-frontend-foundation-design.md`

## Global Constraints

- Every page follows the style tile: `bg-canvas` page, `bg-surface` cards with `border-line`, `bg-accent` primary buttons; use only the components in `src/components/ui/` and token classes, no raw hex.
- Page title, not a greeting. Sentence case everywhere.
- Access token in memory only. Refresh token in `localStorage` under the key `lumiora.refreshToken`.
- At most one `POST /api/auth/refresh` in flight; every request that gets a 401 waits on the same promise. A refresh that fails clears tokens and sends the user to `/login`.
- Never retry `/api/auth/login`, `/api/auth/refresh`, `/api/auth/forgot-password`, `/api/auth/reset-password` on 401.
- API base URL from `import.meta.env.VITE_API_URL`, default `http://localhost:8080`.
- Password rule (mirror of backend `PasswordPolicy`): 8–100 characters with at least one letter and one digit.
- Role names: `SUPER_ADMIN`, `ADMIN`, `TRAINER`, `STUDENT`, `COUNSELOR`, `ACCOUNTANT`.

## Backend contract (verified in code)

| Call | Body | Success `data` | Errors |
|---|---|---|---|
| `POST /api/auth/login` | `{ email, password }` | `AuthResponse` | 401 "Invalid email or password"; 423 locked; 403 inactive; 400 with `errors` map |
| `POST /api/auth/refresh` | `{ refreshToken }` | `AuthResponse` (rotated refresh token) | 401 |
| `POST /api/auth/logout` | `{ refreshToken }` | — | — |
| `GET /api/auth/me` | — | `CurrentUser` | 401 |
| `POST /api/auth/forgot-password` | `{ email }` | — (always success) | 400 |
| `POST /api/auth/reset-password` | `{ token, newPassword }` | — | 400 invalid/expired token |

`AuthResponse = { token, refreshToken, tokenType, expiresIn, email, role, user: CurrentUser }`
`CurrentUser = { id, email, firstName, lastName, fullName, phone, role, status: 'ACTIVE'|'INACTIVE'|'LOCKED', organizationId, organizationName, lastLoginAt }`
Envelope: `{ success, message, data?, errors?, timestamp }`. Reset email links to `${FRONTEND_URL}/reset-password?token=…`.

**Deviation from spec:** the spec says API types are generated from `/v3/api-docs`. The backend is not running on this machine (no Docker), so the few auth types are hand-written from the Java DTOs in this step; generation is added when the first module page needs the wider API (step 4).

## Review Focus

- Five requests fire at once with an expired access token: exactly one refresh call, all five retried with the new token. → Task 2 test.
- Refresh token reused / revoked (refresh returns 401): tokens cleared, user lands on `/login`, no loop of refresh calls. → Task 2 and Task 3 tests.
- Page reload while signed in: user stays on the page they were on, no flash of the login page. → Task 3 test (`status: 'loading'` renders nothing protected yet).
- A Student opens an Admin URL by typing it: sees a "no access" page, not a blank screen or a crash. → Task 4 test.
- Login with a locked account (423) or inactive org (403): the backend's message is shown in the form, not a generic error. → Task 5 test.

---

## File structure

```
frontend/src/
  api/
    types.ts            # ApiEnvelope<T>, AuthResponse, CurrentUser, Role
    client.ts           # api<T>(path, init) + ApiError; configureClient()
    client.test.ts
  auth/
    tokens.ts           # access (memory) + refresh (localStorage) store
    tokens.test.ts
    AuthProvider.tsx    # context: status, user, login, logout
    AuthProvider.test.tsx
    guards.tsx          # RequireAuth, RequireRole, roleHome()
    guards.test.tsx
  pages/
    auth/LoginPage.tsx  ForgotPasswordPage.tsx  ResetPasswordPage.tsx  (+ tests)
    RoleHomePage.tsx    # placeholder dashboards until step 3
    NoAccessPage.tsx  NotFoundPage.tsx
  lib/password.ts       # isValidPassword()
  routes.tsx            # route table
  App.tsx               # providers + router
```

Gallery stays reachable at `/dev/components` (dev builds only).

---

### Task 1: Types and token store

**Files:** Create `src/api/types.ts`, `src/auth/tokens.ts`, `src/auth/tokens.test.ts`, `frontend/.env.example` (`VITE_API_URL=http://localhost:8080`)

**Interfaces:**
- Produces: types `Role`, `CurrentUser`, `AuthResponse`, `ApiEnvelope<T>` exactly as in the contract table; `tokens.getAccess(): string | null`, `tokens.getRefresh(): string | null`, `tokens.set(access: string, refresh: string): void`, `tokens.clear(): void`, `REFRESH_KEY = 'lumiora.refreshToken'`.

- [ ] **Step 1: Write the failing tests** — `set` stores refresh in `localStorage[REFRESH_KEY]` and access only in memory (`localStorage` has no other key); `clear` empties both; `getRefresh` reads from localStorage on a fresh module (use `vi.resetModules()` and re-import).
- [ ] **Step 2: Run** `npx vitest run src/auth/tokens.test.ts` — expected: FAIL (module missing).
- [ ] **Step 3: Implement** — module-level `let access: string | null`.
- [ ] **Step 4: Run** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(frontend): auth types and token store`

---

### Task 2: API client with single-flight refresh

**Files:** Create `src/api/client.ts`, `src/api/client.test.ts`

**Interfaces:**
- Consumes: `tokens`, `AuthResponse`, `ApiEnvelope`.
- Produces:
  - `class ApiError extends Error { status: number; errors?: Record<string, string> }` — `message` is the envelope's `message`, or `"Can't reach the server. Check your connection and try again."` on a network failure (status `0`).
  - `api<T>(path: string, init?: RequestInit & { json?: unknown; auth?: boolean }): Promise<T>` — returns envelope `data`; `json` is serialised with `Content-Type: application/json`; `auth` defaults to `true` (adds `Authorization: Bearer <access>`).
  - `refreshSession(): Promise<AuthResponse>` — single-flight; stores rotated tokens; on failure clears tokens and rejects.
  - `configureClient({ onSessionExpired: () => void })` — called by AuthProvider.

- [ ] **Step 1: Write the failing tests** (mock `globalThis.fetch` with `vi.fn`)

```ts
it('unwraps data from the envelope', …)                         // resolves to data
it('throws ApiError with backend message and status', …)        // 423 → status 423, message from envelope
it('exposes field errors from a 400', …)                         // errors.email === 'Invalid email format'
it('maps a network failure to status 0 with a friendly message', …)
it('sends the bearer token', …)
it('on 401 refreshes once and retries with the new token', …)
it('five parallel 401s trigger exactly one refresh call', async () => {
  // fetch: first 5 data calls → 401; /api/auth/refresh → new tokens; retries → 200
  await Promise.all([1,2,3,4,5].map(() => api('/api/x')))
  expect(fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/api/auth/refresh'))).toHaveLength(1)
})
it('when refresh fails, clears tokens, calls onSessionExpired once and rejects with 401', …)
it('does not try to refresh for /api/auth/login', …)            // 401 from login → ApiError, no refresh call
it('does not refresh when there is no refresh token', …)
```

- [ ] **Step 2: Run** — expected: FAIL.
- [ ] **Step 3: Implement.** Single flight: a module-level `let inflight: Promise<AuthResponse> | null`; set before the fetch, cleared in `finally`. Retry a request at most once. Auth paths listed in Global Constraints never trigger refresh.
- [ ] **Step 4: Run** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(frontend): API client with single-flight token refresh`

---

### Task 3: AuthProvider

**Files:** Create `src/auth/AuthProvider.tsx`, `src/auth/AuthProvider.test.tsx`; install `react-router`, `@tanstack/react-query`

**Interfaces:**
- Consumes: `api`, `refreshSession`, `configureClient`, `tokens`.
- Produces: `AuthProvider({ children })`, `useAuth(): { status: 'loading' | 'signedIn' | 'signedOut'; user: CurrentUser | null; login(email: string, password: string): Promise<CurrentUser>; logout(): Promise<void> }`.

- [ ] **Step 1: Write the failing tests**

```tsx
it('starts signedOut when there is no refresh token', …)
it('restores the session from a stored refresh token on load', …)   // loading → signedIn, user from refresh response
it('signs out when the stored refresh token is rejected', …)          // refresh 401 → signedOut, storage cleared
it('login stores tokens and sets the user', …)
it('logout calls the API, clears tokens and signs out even if the call fails', …)
it('restores only once under React StrictMode', …)                    // render in <StrictMode>, one refresh call
```

- [ ] **Step 2: Run** — expected: FAIL.
- [ ] **Step 3: Implement.** Restore via `refreshSession()` (not `/me`): the access token is not persisted, so refreshing is the only way back in. Guard the StrictMode double effect with a module-level restore promise. `configureClient({ onSessionExpired })` sets state to `signedOut`.
- [ ] **Step 4: Run** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(frontend): AuthProvider restores and manages the session`

---

### Task 4: Route guards, role homes, routing

**Files:** Create `src/auth/guards.tsx`, `src/auth/guards.test.tsx`, `src/pages/RoleHomePage.tsx`, `src/pages/NoAccessPage.tsx`, `src/pages/NotFoundPage.tsx`, `src/routes.tsx`; modify `src/App.tsx`, `src/pages/Gallery.test.tsx` (render `<Gallery/>` directly)

**Interfaces:**
- Produces:
  - `roleHome(role: Role): string` — `SUPER_ADMIN → /super-admin`, `ADMIN → /admin`, `TRAINER → /trainer`, `STUDENT → /student`, `COUNSELOR → /counselor`, `ACCOUNTANT → /accountant`.
  - `RequireAuth` — while `loading` renders a centred spinner; `signedOut` → `<Navigate to="/login" state={{ from: location }} replace/>`; else `<Outlet/>`.
  - `RequireRole({ roles: Role[] })` — wrong role → `<NoAccessPage/>`.
  - Routes: `/login`, `/forgot-password`, `/reset-password` (public; a signed-in user visiting `/login` is sent to `roleHome`), `/` → redirect to `roleHome(user.role)`, one route per role home wrapped in `RequireRole`, `/dev/components` (only when `import.meta.env.DEV`), `*` → NotFoundPage.
  - `RoleHomePage({ title })` — page `h1` with the title ("Admin dashboard", "Student dashboard", …), the signed-in user's name and organisation in `text-ink-muted`, and a secondary "Sign out" Button.

- [ ] **Step 1: Write the failing tests** (render routes in `MemoryRouter` with a stub auth context)

```tsx
it.each([['SUPER_ADMIN','/super-admin'],['ADMIN','/admin'],['TRAINER','/trainer'],['STUDENT','/student'],['COUNSELOR','/counselor'],['ACCOUNTANT','/accountant']])('roleHome(%s) is %s', …)
it('sends a signed-out user to /login and remembers where they were going', …)
it('shows nothing protected while the session is loading', …)
it('a student opening /admin sees the no-access page', …)            // heading "You don't have access to this page"
it('/ redirects a trainer to /trainer', …)
it('signed-in user visiting /login goes to their home', …)
it('unknown path shows the not-found page', …)                      // heading "Page not found"
```

- [ ] **Step 2: Run** — expected: FAIL.
- [ ] **Step 3: Implement** the guards, pages and route table; `App` = `QueryClientProvider` → `AuthProvider` → `BrowserRouter` → routes.
- [ ] **Step 4: Run** the whole suite — expected: PASS.
- [ ] **Step 5: Commit** — `feat(frontend): role-based routing and guards`

---

### Task 5: Login page

**Files:** Create `src/pages/auth/LoginPage.tsx`, `LoginPage.test.tsx`, `src/pages/auth/AuthLayout.tsx` (shared by the three auth pages)

**Interfaces:**
- Consumes: `useAuth().login`, `roleHome`, `Input`, `Button`, `ApiError`.

**Design source:** Figma node `4:2` ("01 · Login") in file `46uJ34KHpAQ0SS3IJNWUGR`: form card on one side, the floating tilted cards on the other (keep them; they are decorative, `aria-hidden`, hidden below the `lg` breakpoint). If Figma is unreachable (Starter plan limit), build from the style tile and note it for the user.

- [ ] **Step 1: Write the failing tests**

```tsx
it('signs in and goes to the role home', …)                          // ADMIN → /admin
it('returns to the page the user was trying to open', …)            // state.from = /admin/batches → navigates there
it('shows required-field errors without calling the API', …)        // "Enter your email", "Enter your password"
it("shows the backend message for wrong password, locked and inactive accounts", …) // 401/423/403 messages in role="alert"
it('disables the button while signing in', …)                       // Button has aria-busy
it('links to forgot password', …)
```

- [ ] **Step 2: Run** — expected: FAIL.
- [ ] **Step 3: Implement.** Page title "Sign in to Lumiora". Email input `type="email" autoComplete="username"`, password `autoComplete="current-password"` with a show/hide toggle button (`aria-label` "Show password"/"Hide password"). Form-level error in a `role="alert"` paragraph in `text-danger`. Tilted cards animate in with `ease-out-soft`, respecting `motion-reduce:`.
- [ ] **Step 4: Run** — expected: PASS.
- [ ] **Step 5: Visual check** against Figma node 4:2 at http://localhost:5173/login (desktop and a 390px-wide window). Fix mismatches.
- [ ] **Step 6: Commit** — `feat(frontend): login page`

---

### Task 6: Forgot and reset password

**Files:** Create `src/lib/password.ts` (+ test), `src/pages/auth/ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx` (+ tests)

**Interfaces:**
- Produces: `isValidPassword(pw: string): boolean` — `/^(?=.*[A-Za-z])(?=.*\d).{8,100}$/`.

- [ ] **Step 1: Write the failing tests**

```ts
it.each([['abcdefg1', true], ['abcdefgh', false], ['12345678', false], ['a1', false], ['a1'.repeat(51), false]])('isValidPassword(%s) is %s', …)
it('forgot password always shows the same confirmation', …)  // "If an account exists for that email, we've sent a reset link."
it('reset page without a token shows an invalid-link message and a link back', …)
it('reset checks the rule and that both passwords match before calling the API', …)
it('successful reset sends the user to /login with a success notice', …) // login page shows "Password updated. Sign in with your new password."
it('expired token shows the backend message', …)
```

- [ ] **Step 2: Run** — expected: FAIL.
- [ ] **Step 3: Implement** both pages inside `AuthLayout`; the login page reads a `notice` from navigation state and shows it above the form.
- [ ] **Step 4: Run** `npm test && npm run lint && npm run build` — expected: all pass.
- [ ] **Step 5: Commit** — `feat(frontend): forgot and reset password pages`
