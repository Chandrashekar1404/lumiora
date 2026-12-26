# Frontend Step 4b: Users and Organizations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task in the current session. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admins and super admins manage users, and super admins manage organizations, from pages built on list, form and dialog pieces that steps 4c-4e reuse.

**Architecture:** Two pages replace placeholders in the existing shell. Each is a filter bar, a `Table`, a `Pager` where the endpoint is paged, and dialogs for create, edit and confirm. Filters live in the URL. Server state stays in TanStack Query; every successful change invalidates all queries, so dashboards and lists agree.

**Tech Stack:** React 19, TypeScript 7, Tailwind v4 tokens, React Router 8, TanStack Query 5, Vitest + Testing Library, native `<dialog>`. `openapi-typescript` 7.13.0 runs through `npx` only.

**Spec:** `docs/superpowers/specs/2026-12-14-frontend-foundation-design.md`

## Global Constraints

- Work on `feature/frontend-users-organizations`, cut from `main`. One commit per task, pushed. The user opens and merges the PR.
- No backend changes and no new entries in `package.json` dependencies or devDependencies.
- Design tokens only, never raw hex. Unfilled badges. Sentence case. JetBrains Mono for codes. No greeting in titles.
- Tests first: watch each new test fail, then pass. Before each commit: all tests, lint and build pass.
- Passwords never go into a URL, the query cache, a log or a toast.
- `docs/api/lumiora-role-accounts.postman_collection.json` stays out of commits.

## Backend rules the pages must follow

| Rule | Effect on the page |
|---|---|
| `GET /api/users` filters by `role`, `status`, `search`, `organizationId`; `page` starts at 0; `size` 20 | Pager shows `page + 1` |
| An admin sees and creates users in their own organization only | No organization column, filter or field for admins; `organizationId` is not sent |
| A super admin must name an active organization, except for a `SUPER_ADMIN` user, who has none | Organization field required, lists active organizations, hidden for role Super admin |
| Only a super admin may assign `SUPER_ADMIN`; an existing user cannot move between `SUPER_ADMIN` and the other roles | Edit never offers that move |
| Nobody can deactivate themselves or change their own role; changing an email, role or password ends that user's sessions | Own row shows "You" and has no actions; dialogs say the user must sign in again |
| `locked` is a temporary lockout after failed sign-ins, while `status` stays `ACTIVE` | Badge "Locked"; the status filter offers only Active and Inactive |
| Reset email is silently skipped for a non-active user, and only logged when mail is off | Action shown for active users only; the toast says "requested", not "sent" |
| Deactivating an organization signs out and blocks all of its users | Confirm dialog says so |
| Updates skip `null` fields and store `''` | Edit sends `''` for a cleared optional field; create leaves it out |
| 400 replies carry `errors` by field; 409 carries only `message` | Field errors go under fields; anything else goes above the buttons |

## Review Focus

1. Double click or Enter twice on Save: one request is sent. (Task 2)
2. Deactivating the only user on the last page of a filtered list: the list goes to the last page that exists, not an empty one. (Task 3)
3. A slow reply to an old search arriving after a newer one: the list shows the newer search. (Task 3)
4. Closing a dialog and opening it for another user: no value, error or password from the first remains. (Task 4)
5. A failed activate, unlock or password change: the dialog stays open with the reason, and nothing claims success. (Task 5)

## File Structure

| File (`frontend/`) | Responsibility |
|---|---|
| `scripts/api-types.mjs`, `src/api/schema.d.ts` | Regenerate and hold the generated types |
| `src/api/contract.ts` | Compile-time check of hand-written reply types against the schema |
| `src/components/ui/{Dialog,ConfirmDialog,Select,Pager,Toast}.tsx` | Shared pieces |
| `src/components/ui/toastContext.ts`, `src/lib/useSubmit.ts`, `src/lib/useListParams.ts` | Shared hooks |
| `src/api/users.ts`, `src/api/organizations.ts`, `src/api/useInvalidateAll.ts` | Queries and mutations |
| `src/pages/users/{UsersPage,UserFormDialog,UserActions,SetPasswordDialog}.tsx` | Users, both roles |
| `src/pages/organizations/{OrganizationsPage,OrganizationFormDialog}.tsx` | Organizations |

---

### Task 1: Generated API types

**Files:** Create `scripts/api-types.mjs`, `src/api/schema.d.ts`, `src/api/contract.ts`. Modify `package.json` (scripts only), `src/api/types.ts`.

**Interfaces:**
- Produces: `type Schemas = components['schemas']` exported from `src/api/contract.ts`; `User` and the full `Organization` in `src/api/types.ts`.

The generator supports TypeScript 5 only and we use 7, so it runs with its own copy. It marks every reply field optional and drops `null`, so reply types stay hand-written and are checked against the schema. Request bodies use the generated types directly.

- [ ] **Step 1:** `scripts/api-types.mjs` runs `npx --yes -p openapi-typescript@7.13.0 -p typescript@5 openapi-typescript <url> -o src/api/schema.d.ts`, where `<url>` is `process.env.API_DOCS_URL ?? 'http://localhost:8080/v3/api-docs'`, and exits with the generator's code. Add the script `"api:types": "node scripts/api-types.mjs"`.
- [ ] **Step 2:** Run `npm run api:types`. Expected: `src/api/schema.d.ts` contains `UserCreateRequest`.
- [ ] **Step 3:** In `types.ts` add the types below and replace the comment at the top of the file with the rule stated above.

```ts
/** GET /api/users item. `locked` is a temporary lockout after failed sign-ins; `status` stays ACTIVE. */
export type User = {
  id: number; firstName: string; lastName: string | null; fullName: string; email: string; phone: string | null
  role: Role; status: UserStatus; locked: boolean; organizationId: number | null; organizationName: string | null
  lastLoginAt: string | null; createdAt: string
}
export type Organization = {
  id: number; name: string; code: string; email: string | null; phone: string | null; address: string | null
  active: boolean; createdAt: string
}
```

- [ ] **Step 4:** `contract.ts` holds the check. Cover `User`/`UserResponse` and `Organization`/`OrganizationResponse`, then every other reply type in `types.ts` that has a schema.

```ts
/** Fails to compile when T names a field the backend's reply S does not have, or a value it cannot hold. */
type Matches<T, S> = [Exclude<keyof T, keyof S>] extends [never]
  ? { [K in keyof T & keyof S]: NonNullable<T[K]> extends NonNullable<S[K]> ? never : K }[keyof T & keyof S] extends never
    ? true : false
  : false
```

- [ ] **Step 5:** Prove it works: rename `User.locked` to `isLocked`, run `npx tsc -b`, expect an error in `contract.ts`, and undo. A mismatch in an existing type is a finding: correct the type and its users in this task.
- [ ] **Step 6:** Run all checks and commit `feat(frontend): generate API types from the backend`.

### Task 2: Shared dialog, form, pager and toast pieces

**Files:** Create the shared pieces and hooks listed above, each with a test file. Modify `src/components/ui/index.ts`, `src/App.tsx`, `src/test/{setup.ts,api.ts,renderApp.tsx}`, `src/styles/index.css`, `src/pages/Gallery.tsx`, `src/components/PageHeader.tsx`.

**Interfaces (produces):**

```ts
Dialog(props: { title: string; description?: ReactNode; onClose: () => void; busy?: boolean; children: ReactNode })
ConfirmDialog(props: { title: string; description: ReactNode; confirmLabel: string; danger?: boolean
  onConfirm: () => Promise<unknown>; onClose: () => void })
Select(props: SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; hint?: string
  options: { value: string; label: string }[]; placeholder?: string; hideLabel?: boolean })
Pager(props: { page: number; totalPages: number; totalElements: number; size: number; onPage: (page: number) => void })
useToast(): (message: string) => void                      // ToastProvider wraps the routes in App and renderAt
useSubmit(action: () => Promise<unknown>, onDone: () => void):
  { submit: () => Promise<void>; busy: boolean; fieldErrors: Record<string, string>; formError: string | null }
useListParams<K extends string>(keys: readonly K[]):
  { values: Record<K, string>; page: number; set: (key: K, value: string) => void; setPage: (page: number) => void }
PageHeader gains `actions?: ReactNode`
```

Decisions:
- `Dialog` is a native `<dialog>` opened with `showModal()`, which supplies the focus trap, Escape and the inert page. It is mounted only while open, so state never carries over. Focus returns to the control that opened it. Escape, the close button and the backdrop close it, except while `busy`. Max width 480px; below 640px it fills the width with a 16px margin and scrolls inside.
- `setup.ts` defines `showModal`/`close` on `HTMLDialogElement.prototype` only if jsdom lacks them.
- `useSubmit` guards with a ref, because a second click can arrive before `busy` renders. `ApiError.errors` becomes `fieldErrors`; if there are none, `message` becomes `formError`.
- `useListParams` keeps filters and `page` (1-based in the URL) in the query string. `set` removes empty values and `page`, and replaces the history entry; `setPage` pushes one. A `page` that is not a positive integer means 1. `page` in the hook's result is 0-based, as the backend expects.
- Toasts sit bottom right in a `role="status"` region, one at a time, for 5 seconds.
- `stubApi` route keys may start with a method (`'POST /api/users'`), which beats a key without one. New `sentBodies(method: string, path: string): unknown[]` in `test/api.ts` returns the parsed JSON bodies sent.

- [ ] **Step 1:** Write these tests and see them fail:
  - Dialog: `is named by its title`; `closes on Escape and on the close button`; `does not close while busy`; `returns focus to the button that opened it`.
  - ConfirmDialog: `stays open and shows the reason when the action fails`; `calls the action once on a double click`; `closes after success`.
  - Select: `links label, options and error`.
  - Pager: page 1 of 45 users at size 20 reads `21-40 of 45`; Previous is disabled at page 0 and Next at the last page; renders nothing when `totalElements` is 0.
  - useSubmit: `sends one request for two calls in the same tick`; `puts field errors under fields and a conflict message on the form`; `clears old errors on the next submit`.
  - useListParams: `reads filters and page from the URL`; `changing a filter goes back to the first page`; `treats page=abc and page=-2 as the first page`.
  - Toast: `announces the message`; `disappears after 5 seconds`.
- [ ] **Step 2:** Implement, and add each piece to the Gallery.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): shared dialog, select, pager and toast`.

### Task 3: Users list

**Files:** Create `src/api/users.ts`, `src/pages/users/UsersPage.tsx`, `src/pages/users/UsersPage.test.tsx`. Modify `src/routes.tsx`. Role names come from the existing `roleLabel`.

**Interfaces:**
- Consumes: `useListParams`, `Pager`, `Select`, `User`.
- Produces: `useUsers(params: { role: string; status: string; search: string; organizationId: string; page: number })`; `USERS_PAGE_SIZE = 20`; `UsersPage()`; `modulePages: Partial<Record<Role, Record<string, ReactNode>>>` in `routes.tsx`, falling back to `ModulePlaceholder`.

Decisions:
- Columns: Name (email beneath), Role, Phone, Status, Last sign-in (`Never` if null), and an actions column. A super admin also sees Organization (`—` if none).
- Filters: Search, Role, Status, and Organization for super admins. Search waits 300 ms after typing; the box itself updates at once.
- Subtitle: `23 users`, or `1 user`. Status badge: `INACTIVE` "Inactive" neutral; else `LOCKED` or `locked` "Locked" danger; else "Active" success.
- The query uses `placeholderData: keepPreviousData` and passes `signal` to `fetch`.
- Empty with filters: "No users match these filters" with a Clear filters button. Empty without: "No users yet".

- [ ] **Step 1:** Write these tests and see them fail:
  - `shows each user with role, status and last sign-in`
  - `sends the filters and page from the URL`: `/admin/users?role=TRAINER&status=ACTIVE&page=2` requests `role=TRAINER`, `status=ACTIVE`, `page=1`, `size=20`
  - `an admin sees no organization column or filter and never sends organizationId`
  - `a super admin can filter by organization`
  - `typing in search sends one request after a pause and returns to the first page`
  - `shows the newer search when the older reply arrives last`
  - `a locked user shows Locked, a deactivated one Inactive`
  - `goes to the last page that exists when the current one is empty`: `page: 2, totalPages: 2, content: []` ends at `page=2` in the URL
  - `shows an error with Try again when the list fails`
  - `a trainer cannot open /admin/users`
- [ ] **Step 2:** Implement and route `users` for `ADMIN` and `SUPER_ADMIN`.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): users list with search and filters`.

### Task 4: Create and edit users

**Files:** Create `src/pages/users/UserFormDialog.tsx` and its test. Modify `src/api/users.ts`, `src/pages/users/UsersPage.tsx`.

**Interfaces:**
- Consumes: `Dialog`, `useSubmit`, `useToast`, `Schemas`, `isValidPassword`, `PASSWORD_RULE`.
- Produces: `createUser(body: Schemas['UserCreateRequest'])`, `updateUser(id: number, body: Schemas['UserUpdateRequest'])`; `UserFormDialog(props: { user?: User; onClose: () => void })`; `useInvalidateAll(): () => Promise<void>` in `src/api/useInvalidateAll.ts`.

Decisions:
- Create fields: first name, last name, email, phone, role, organization (super admin), initial password with show/hide, and "Send a welcome email" (on). Edit has no password, organization or email checkbox.
- Checks before sending, with the backend's wording: first name required; email required and in email form; phone `^\+?[0-9]{7,15}$`; password policy; role required; organization required unless role is Super admin. The first invalid field gets focus.
- Edit sends only changed fields. With nothing changed it closes without a request.
- When email or role changes, edit shows: "They'll be signed out and need to sign in again."
- Toasts: `Added Asha Reddy`, `Saved changes to Asha Reddy`.

- [ ] **Step 1:** Write these tests and see them fail:
  - `an admin creates a trainer`: the body has the typed values, `role: 'TRAINER'`, `sendWelcomeEmail: true`, and no `organizationId`
  - `a super admin must pick an organization, and only active ones are offered`
  - `choosing Super admin hides the organization and does not send one`
  - `an admin is not offered the Super admin role`
  - `shows every missing field and focuses the first`
  - `shows "A user with this email already exists" and keeps what was typed`
  - `edit sends only what changed, and '' for a cleared last name`
  - `edit offers no move into or out of Super admin`
  - `opening another user shows their values and no old error`
- [ ] **Step 2:** Implement, with an "Add user" button in the page header.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): add and edit users`.

### Task 5: User account actions

**Files:** Create `src/pages/users/UserActions.tsx`, `src/pages/users/SetPasswordDialog.tsx` and tests. Modify `src/api/users.ts`, `src/pages/users/UsersPage.tsx`.

**Interfaces:**
- Consumes: `ConfirmDialog`, `UserFormDialog`, `useSubmit`, `useToast`.
- Produces: `UserActions(props: { user: User; isSelf: boolean })`; `deactivateUser`, `activateUser`, `unlockUser`, `sendPasswordReset` as `(id: number) => Promise<void>`; `setUserPassword(id: number, newPassword: string): Promise<void>`.

Decisions: each row has an Edit button and a "More actions for <name>" button that opens a dialog listing what applies. A dialog, not a dropdown, because the table scrolls sideways and would clip a menu.

| Action | Offered when | Request |
|---|---|---|
| Unlock | `locked` or status `LOCKED` | `POST /{id}/unlock` |
| Send password reset email | status `ACTIVE` | `POST /{id}/send-password-reset` |
| Set a new password | always | `PUT /{id}/password` |
| Deactivate (danger) | status is not `INACTIVE` | `DELETE /{id}` |
| Activate | status `INACTIVE` | `PUT /{id}/activate` |

Deactivate text: "Asha Reddy will be signed out and can't sign in until you activate the account again. Their records are kept."

- [ ] **Step 1:** Write these tests and see them fail:
  - `offers the actions that fit an active, a locked and an inactive user`
  - `my own row shows You and no actions`
  - `deactivating asks first, then refreshes the list`
  - `a refused action keeps the dialog open with the reason and shows no toast`
  - `a new password must meet the rule and match its confirmation`
  - `the password appears in the request body only`: not in any URL or toast
  - `reset email says requested, not sent`
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): unlock, deactivate and reset passwords for users`.

### Task 6: Organizations

**Files:** Create `src/api/organizations.ts`, `src/pages/organizations/{OrganizationsPage,OrganizationFormDialog}.tsx` and tests. Modify `src/api/superAdmin.ts` (move `useOrganizations` out), its importers, `src/routes.tsx`.

**Interfaces:**
- Consumes: everything from Task 2, `Schemas`, `useInvalidateAll`.
- Produces: `useOrganizations()`, `createOrganization(body: Schemas['OrganizationCreateRequest'])`, `updateOrganization(id: number, body: Schemas['OrganizationUpdateRequest'])`, `setOrganizationActive(id: number, active: boolean)`.

Decisions:
- Route `organizations` for `SUPER_ADMIN` only. The endpoint is not paged, so search (name or code) and status filter in the browser, still kept in the URL.
- Columns: Name, Code (mono), Email, Phone, Status, actions (Edit; Deactivate or Activate; "Users", which opens `/super-admin/users?organizationId=<id>`).
- Checks: name required, up to 150; code `^[A-Za-z0-9_-]{2,50}$`, shown in capitals as typed because the backend stores it so; email form if given; phone up to 20; address up to 255.
- Deactivate text: "Everyone in Lumiora Institute will be signed out and can't sign in until you activate it again. Its records are kept."

- [ ] **Step 1:** Write these tests and see them fail:
  - `lists organizations and filters by name, code and status`
  - `creates one, leaving out empty optional fields`
  - `edit clears an address by sending ''`
  - `rejects a code with spaces before sending`
  - `shows a duplicate-code conflict and keeps what was typed`
  - `deactivating warns that everyone is signed out`
  - `Users opens the users list for that organization`
  - `an admin cannot open /super-admin/organizations`
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): organizations`.

### Task 7: Browser check

- [ ] **Step 1:** As `test.admin@lumiora.com` in Chrome at 390, 1280 and 1440 px: list, each filter, pager, dialogs. Check for cut-off text, sideways page scroll, console errors, failed requests, and keyboard use (Tab stays in the dialog, Escape closes it, focus returns).
- [ ] **Step 2:** If the user approved it, create one user named `Test Temp` in Lumiora Institute, then edit, set a password, deactivate and activate that user only. Leave the account deactivated: the backend has no delete.
- [ ] **Step 3:** Super admin pages need a super admin session. The user signs in, or agrees to another way. Organizations are viewed only; creating or deactivating one needs the user's approval first.
- [ ] **Step 4:** Fix findings, each with a failing test first, and commit `fix(frontend): users and organizations browser findings`.
- [ ] **Step 5:** Review the whole branch against Review Focus, and hand over for the PR.

## Left out on purpose

- Editing your own account and changing your own password: belongs on a profile page, which no step covers yet.
- Moving a user to another organization, and deleting users or organizations: the backend has neither.
- Sorting by column: the backend's default, by first name, is enough here.
