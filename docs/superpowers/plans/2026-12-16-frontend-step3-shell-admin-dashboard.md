# Frontend step 3: app shell + Admin dashboard — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every signed-in role gets the same app shell (sidebar menu driven by role, top bar with notifications and account menu), and Admins land on a real dashboard built from the approved Figma frame "02 · Admin dashboard" (node 5:11) and fed by live backend data.

**Architecture:** A layout route `AppShell` (sidebar + top bar + `<Outlet/>`) wraps each role's home. The menu comes from one config file (`src/shell/nav.ts`). Every menu entry already routes to a placeholder page inside the shell, so navigation works before the module pages exist (step 4). The Admin dashboard is a page of cards, each with its own TanStack Query hook, so one failing endpoint breaks only its card.

**Tech Stack:** React 19, React Router v8 (`react-router`), TanStack Query v5, Tailwind v4 tokens, lucide-react icons, Vitest + Testing Library (fetch stubbed with `vi.stubGlobal`, as in `src/app.flow.test.tsx`).

**Spec:** `docs/superpowers/specs/2026-12-14-frontend-foundation-design.md`

## Global Constraints

- Style tile only: `bg-canvas` page, `bg-surface` cards with `border-line`, `text-ink` / `text-ink-muted`, `accent` for links/active/focus. Token classes only, no raw hex.
- Badges have no fill (use the existing `Badge`). Tables use sentence-case headers (use the existing `Table`). JetBrains Mono (`mono: true`) for receipt numbers.
- Pages open with a page title ("Dashboard"), not a greeting.
- Charts: one accent per chart: `accent-bright` (#FB542B) for the single highlighted bar, every other bar `bg-line`.
- Motion: `ease-out-soft` (`cubic-bezier(0.22, 1, 0.36, 1)`), no springs; respect `prefers-reduced-motion`.
- Desktop-first, usable on a phone: sidebar is fixed at `lg` (1024px) and up, a drawer below it.
- Money: `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })` → `₹24,000`.
- Dates sent to the backend are local `YYYY-MM-DD`, never `toISOString()` (that shifts the day in IST).
- API types stay hand-written in `src/api/types.ts` for this step (generation is step 4, per the step-2 plan).

## Figma frame → data (verified against backend code)

Layout from Figma metadata (the screenshot was blocked by the Figma Starter MCP limit): sidebar 256px, logo top, grouped nav (group labels: Admissions, Academics, Finance, Organization), nav rows 38px with 18px icons and an optional count on the right; main area padding 32px; top bar 44px; page header; KPI row of 4 stat cards; row of 2 equal cards (Enrollments chart, Lead pipeline); row of 2 cards at ~460/636px (Today's classes, Recent payments). Gaps 16px between cards, 24px between rows.

| Figma element | Source | Rule |
|---|---|---|
| Nav count on Leads | `GET /api/dashboard/me` → `admin.leadsByStatus.NEW` | hide when 0 |
| Nav count on Fees & payments | `GET /api/dashboard/finance` → `summary.overdueFeeAccounts` | hide when 0 |
| Bell dot | `GET /api/dashboard/me` → `unreadNotifications` | dot when > 0; `aria-label="Notifications, 3 unread"` |
| Account block | `useAuth().user` | initials of first+last name; second line `"{roleLabel} · {organizationName}"` (org omitted when null) |
| Page subtitle | today + finance | `"Wednesday, 16 December 2026 · 37 fee accounts overdue"`; drop the second part when 0 |
| KPI 1 "Students" | `admin.totalStudents` | |
| KPI 2 "Active batches" | `admin.batchesByStatus.ONGOING ?? 0` | |
| KPI 3 "Attendance, last 30 days" | `admin.attendancePercentageLast30Days` | `"86.4%"` (one decimal); `"—"` when null |
| KPI 4 "Overdue fees" | `finance.summary.overdueAmount` | INR |
| Enrollments chart | 6 × `GET /api/reports/enrollments?fromDate=&toDate=` (one per calendar month, oldest first, current month last) → `totalEnrollments` | subtitle `"Last 6 months · {sum} new students"`; current month bar highlighted |
| Lead pipeline | `admin.leadsByStatus` | stages in order NEW "New", CONTACTED "Contacted", INTERESTED "Interested", FOLLOW_UP "Follow-up due", CONVERTED "Converted"; bar width = count / max(count); footnote `"{round(CONVERTED / total × 100)}% of leads converted"` where total includes LOST; subtitle "All leads"; header link "Open" → `leads` |
| Today's classes | `GET /api/timetable` (list, org-scoped for ADMIN) | keep `active && dayOfWeek === today` (`'MONDAY'…'SUNDAY'`), sort by `startTime`; row: `HH:mm`, `"{courseName ?? batchName} · {batchName}"`, `"{trainerName} · {room ?? 'No room'}"`, badge; subtitle `"{n} sessions"`; link "Timetable" → `timetable` |
| Class badge | now vs start/end | before start "Upcoming" `neutral`; between "In progress" `accent`; after end "Finished" `success` |
| Recent payments | `GET /api/payments?size=5` (default sort `paymentDate` desc) → `PageResponse<PaymentResponse>.content` | columns Receipt (mono), Student, Amount (right), Method, Status; link "View all" → `fees` |
| Payments subtitle | `GET /api/payments?from={today}&to={today}&status=SUCCESS&size=1` → `totalElements` | `"{n} payments today"` (`"1 payment today"`) |
| Payment status | `status` | SUCCESS "Paid" `success`; CANCELLED "Cancelled" `danger` |
| Method label | `paymentMethod` | CASH Cash, UPI UPI, CARD Card, BANK_TRANSFER Bank transfer, CHEQUE Cheque, ONLINE Online, OTHER Other |

**Left out on purpose (tell the user):** the Figma search box (⌘K) — the backend has no search endpoint, so a dead box would mislead; the two page-header buttons — their labels weren't readable without the screenshot and their target pages don't exist until step 4; KPI deltas — the backend returns no previous-period figures.

## Review Focus

- A brand-new organization (all counts 0, no leads, no payments, no classes today): every card shows a sensible empty state, the chart renders with flat bars, no `NaN%`, no division by zero. → Task 4, 5, 6 tests.
- One endpoint fails (e.g. `/api/reports/enrollments` returns 500) while the rest succeed: only that card shows "Couldn't load this. Try again", the others render. → Task 4 test.
- Attendance percentage is `null` (no attendance recorded yet): KPI shows "—", not "null%". → Task 4 test.
- Month boundaries computed in IST late at night: `2026-12-01` to `2026-12-31`, not `2026-11-30`. → Task 3 test.
- Phone width: menu opens as a drawer, closes on picking an entry and on Escape; very long org or student names truncate instead of pushing the layout. → Task 2 test (drawer); truncation via existing `truncate` classes, checked in the browser in Task 7.

---

## File structure

```
frontend/src/
  lib/format.ts              # formatInr, formatPercent, localIsoDate, monthRanges, initials, longDate
  lib/format.test.ts
  api/types.ts               # + DashboardOverview, RoleDashboard, FinanceDashboard, EnrollmentReport, Timetable, Payment, PageResponse
  api/dashboard.ts           # query hooks (TanStack Query) for the dashboard and nav counts
  shell/nav.ts               # per-role menu config
  shell/nav.test.ts
  shell/AppShell.tsx         # layout route: sidebar + top bar + Outlet; drawer on small screens
  shell/Sidebar.tsx
  shell/TopBar.tsx
  shell/AppShell.test.tsx
  pages/ModulePlaceholder.tsx     # title + EmptyState "Coming in a later step"
  pages/admin/AdminDashboardPage.tsx
  pages/admin/KpiRow.tsx
  pages/admin/EnrollmentsCard.tsx
  pages/admin/LeadPipelineCard.tsx
  pages/admin/TodaysClassesCard.tsx
  pages/admin/RecentPaymentsCard.tsx
  pages/admin/CardError.tsx       # shared error line + "Try again"
  pages/admin/AdminDashboardPage.test.tsx
  routes.tsx                 # role homes become AppShell layouts
  app.flow.test.tsx          # update expectations
  pages/RoleHomePage.tsx     # becomes the in-shell placeholder dashboard for non-admin roles
```

---

### Task 1: Formatting helpers

**Files:** Create `src/lib/format.ts`, `src/lib/format.test.ts`

**Interfaces — Produces:**
- `formatInr(amount: number): string`
- `formatPercent(value: number | null): string` — one decimal, `"—"` for null
- `localIsoDate(d: Date): string` — `YYYY-MM-DD` from local fields
- `monthRanges(today: Date, count: number): { label: string; from: string; to: string; current: boolean }[]` — oldest first; `label` is short month (`'Jul'`)
- `longDate(d: Date): string` — `'Wednesday, 16 December 2026'` via `toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })`
- `initials(first: string, last: string): string` — `'PS'`, uppercase, handles empty last name

- [ ] **Step 1: Write failing tests**
  - `formatInr(24000)` → `'₹24,000'`; `formatInr(142000)` → `'₹1,42,000'`
  - `formatPercent(86.43)` → `'86.4%'`; `formatPercent(null)` → `'—'`
  - `localIsoDate(new Date(2026, 11, 1, 23, 30))` → `'2026-12-01'`
  - `monthRanges(new Date(2026, 11, 16), 6)` → 6 items, first `{ label: 'Jul', from: '2026-07-01', to: '2026-07-31', current: false }`, last `{ label: 'Dec', from: '2026-12-01', to: '2026-12-31', current: true }`; Feb in a range from `new Date(2028, 2, 1)` ends `'2028-02-29'`
  - `monthRanges(new Date(2027, 0, 10), 2)[0].from` → `'2026-12-01'` (year rollover)
  - `initials('Priya', 'Sharma')` → `'PS'`; `initials('Priya', '')` → `'P'`
- [ ] **Step 2:** `npx vitest run src/lib/format.test.ts` → FAIL (module not found)
- [ ] **Step 3:** Implement. Month end via `new Date(y, m + 1, 0)`.
- [ ] **Step 4:** Same command → PASS
- [ ] **Step 5:** Commit `feat(frontend): formatting helpers for money, dates and percentages`

### Task 2: App shell (sidebar, top bar, role menus, placeholder pages)

**Files:** Create `src/shell/nav.ts`, `src/shell/nav.test.ts`, `src/shell/AppShell.tsx`, `src/shell/Sidebar.tsx`, `src/shell/TopBar.tsx`, `src/shell/AppShell.test.tsx`, `src/pages/ModulePlaceholder.tsx`; add the dashboard types/hooks needed for nav counts to `src/api/types.ts` and `src/api/dashboard.ts`; modify `src/routes.tsx`, `src/pages/RoleHomePage.tsx`, `src/app.flow.test.tsx`

**Interfaces — Produces:**
- `nav.ts`:
  ```ts
  export type NavCountKey = 'newLeads' | 'overdueFees'
  export type NavItem = { label: string; path: string; icon: LucideIcon; count?: NavCountKey }  // path relative to role home, '' = dashboard
  export type NavGroup = { label?: string; items: NavItem[] }
  export function navFor(role: Role): NavGroup[]
  export function allPaths(role: Role): { path: string; label: string }[]  // non-dashboard items, for routing
  ```
  Menus (first group unlabeled, holds Dashboard `''` `LayoutDashboard`):
  - ADMIN (matches Figma): Admissions — Leads `leads` `UserPlus` count `newLeads`; Academics — Courses & batches `courses` `BookOpen`, Enrollments `enrollments` `GraduationCap`, Timetable `timetable` `CalendarDays`, Attendance `attendance` `ClipboardCheck`, Exams & results `exams` `FileText`, Certificates `certificates` `Award`; Finance — Fees & payments `fees` `Wallet` count `overdueFees`, Reports `reports` `ChartColumn`; Organization — Users `users` `Users`, Audit log `audit-log` `Shield`
  - SUPER_ADMIN: Platform — Organizations `organizations` `Building2`, Users, Audit log; Insights — Reports
  - TRAINER: Teaching — Timetable, Attendance, Assignments `assignments` `NotebookPen`, Exams & results, Materials `materials` `FolderOpen`
  - STUDENT: Learning — Timetable, Attendance, Assignments, Exams & results, Materials, Certificates; Finance — Fees `fees` `Wallet`
  - COUNSELOR: Admissions — Leads (no count), Courses & batches
  - ACCOUNTANT: Finance — Fees & payments, Reports
- `api/types.ts`: `DashboardOverview` (fields of backend `DashboardResponse`; status maps typed `Partial<Record<BatchStatus|LeadStatus|…, number>>`; `attendancePercentageLast30Days: number | null`), `RoleDashboard = { role: string; unreadNotifications: number; admin: DashboardOverview | null }` (other sections typed `unknown` for now), `FinanceSummary` (the `overdueFeeAccounts: number; overdueAmount: number` fields at least, named as in backend), `FinanceDashboard = { summary: FinanceSummary }`
- `api/dashboard.ts`: `useMyDashboard()` → `useQuery({ queryKey: ['dashboard','me'], queryFn: () => api<RoleDashboard>('/api/dashboard/me') })`; `useFinanceDashboard(enabled: boolean)` key `['dashboard','finance']`; `useNavCounts(role: Role): Partial<Record<NavCountKey, number>>` (finance query only enabled for ADMIN)
- `AppShell` — layout route component; reads role from `useAuth()`; renders `<Sidebar>`, `<TopBar onOpenMenu>`, `<main><Outlet/></main>` inside `max-w-[1184px]`-ish main column with `px-4 sm:px-8 py-5`
- `ModulePlaceholder({ title }: { title: string })` — `<h1>` title + `EmptyState` title "Coming in a later step" description "This page is being built. Use the menu to go back to the dashboard."

Behaviour: active nav row (React Router `NavLink`, `end` for dashboard) gets `bg-canvas text-ink font-medium` and an `accent` icon; inactive rows `text-ink-muted hover:bg-canvas`. Counts render as a small muted number at the row's right, hidden when 0/undefined. Account button opens a menu (`role="menu"`) with "Sign out" (calls `logout`); closes on Escape and outside click. Below `lg`, the sidebar is hidden and a `Menu` button in the top bar opens it as a drawer (`role="dialog"`, `aria-label="Menu"`) over a dimmed backdrop; it closes on route change, Escape, and backdrop click. Slide-in uses `transition-transform duration-300 ease-out-soft`, `motion-reduce:transition-none`.

Routes: for each role, `<Route path={roleHome(role)} element={<AppShell/>}>` with index → `RoleHomePage` for every role (Task 4 swaps ADMIN to `AdminDashboardPage`), one child per `allPaths(role)` → `ModulePlaceholder`, `path="notifications"` → `ModulePlaceholder title="Notifications"`, `path="*"` → `NotFoundPage`. Still inside `RequireRole`. `RoleHomePage` drops its own sign-out header (the shell has it) and renders just `<h1>Dashboard</h1>` + EmptyState "Your dashboard is coming in a later step".

- [ ] **Step 1: Write failing tests**
  - `nav.test.ts`: `navFor('ADMIN')` group labels equal `[undefined, 'Admissions', 'Academics', 'Finance', 'Organization']`; ADMIN item labels in order equal the Figma list above; every role's first item is `{ label: 'Dashboard', path: '' }`; no role has duplicate paths.
  - `AppShell.test.tsx` (render `AppRoutes` in `MemoryRouter` with a signed-in ADMIN, fetch stubbed per URL: `/api/auth/refresh` → AuthResponse, `/api/dashboard/me` → `{ role:'ADMIN', unreadNotifications: 3, admin: { …, leadsByStatus: { NEW: 12 } } }`, `/api/dashboard/finance` → `{ summary: { overdueFeeAccounts: 37, … } }`; seed `localStorage['lumiora.refreshToken']` as step 2's tests do):
    - sidebar nav has a link "Leads" whose text includes `12`, and "Fees & payments" includes `37`
    - button `Notifications, 3 unread` exists
    - clicking "Leads" shows heading "Leads" and the "Coming in a later step" text, and the Leads link has `aria-current="page"`
    - opening the account menu and clicking "Sign out" lands on `/login`
    - drawer: click "Open menu", dialog "Menu" visible; click "Timetable" inside it → heading "Timetable" and dialog gone; reopen, press Escape → dialog gone
    - a TRAINER sees "Assignments" and does not see "Leads"
    - `/admin/does-not-exist` renders the not-found page inside the shell (sidebar still present)
  - `app.flow.test.tsx`: change the requested page to `/admin/leads` and the awaited heading to `'Leads'`.
- [ ] **Step 2:** `npx vitest run src/shell src/app.flow.test.tsx` → FAIL
- [ ] **Step 3:** Implement the files above; logo: move `Logo` out of `AuthLayout.tsx` into `src/components/Logo.tsx` and use it in both places.
- [ ] **Step 4:** `npm test` → all PASS (the existing guard tests still pass)
- [ ] **Step 5:** `npm run lint && npm run build` → no errors
- [ ] **Step 6:** Commit `feat(frontend): app shell with role menus, top bar and placeholder pages`; push

### Task 3: Dashboard data hooks

**Files:** Modify `src/api/types.ts`, `src/api/dashboard.ts`; Create `src/api/dashboard.test.ts`

**Interfaces — Produces** (all `useQuery` hooks; consumers read `data`, `isPending`, `isError`, `refetch`):
- `useEnrollmentTrend(today: Date)` → `{ label: string; count: number; current: boolean }[]`; key `['reports','enrollments-trend', localIsoDate(today)]`; runs the 6 `monthRanges(today, 6)` requests with `Promise.all` against `/api/reports/enrollments?fromDate={from}&toDate={to}` and maps `totalEnrollments`
- `useTodaysClasses(now: Date)` → `TimetableEntry[]` filtered and sorted as in the table above; key `['timetable','all']` with `select` doing the filtering
- `useRecentPayments()` → `Payment[]` from `/api/payments?size=5`, key `['payments','recent']`
- `usePaymentsTodayCount(today: Date)` → `number` from `/api/payments?from={d}&to={d}&status=SUCCESS&size=1` → `totalElements`, key `['payments','today', d]`
- types: `TimetableEntry` (`id, dayOfWeek, startTime: string 'HH:mm:ss', endTime, room: string|null, topic, active, batchName, courseName: string|null, trainerName: string|null`), `Payment` (`id, receiptNumber, studentName, amount: number, paymentDate, paymentMethod: PaymentMethod, status: 'SUCCESS'|'CANCELLED'`), `PaymentMethod` union, `PageResponse<T>` (`content, page, size, totalElements, totalPages, first, last`), `EnrollmentReport = { totalEnrollments: number }`
- `classStatus(entry: TimetableEntry, now: Date): 'upcoming' | 'inProgress' | 'finished'` exported from `dashboard.ts` (pure, compares `HH:mm` strings to local time)

- [ ] **Step 1: Write failing tests** (hooks rendered with `renderHook` inside a fresh `QueryClientProvider`, `retry: false`; fetch stubbed and its URLs recorded)
  - trend: with `today = new Date(2026, 11, 16, 23, 45)` exactly 6 calls are made, the last URL contains `fromDate=2026-12-01&toDate=2026-12-31`, result labels `['Jul','Aug','Sep','Oct','Nov','Dec']`, last `current: true`
  - today's classes: given entries on WEDNESDAY (one inactive, one at 14:00, one at 09:30) and one on MONDAY, with `now` a Wednesday → two entries, 09:30 first
  - `classStatus` at 10:00 for 09:30–11:00 → `'inProgress'`; 11:00–12:00 → `'upcoming'`; 08:00–09:00 → `'finished'`
  - payments today: URL contains `status=SUCCESS` and `from=2026-12-16&to=2026-12-16`; returns `totalElements`
- [ ] **Step 2:** `npx vitest run src/api/dashboard.test.ts` → FAIL
- [ ] **Step 3:** Implement
- [ ] **Step 4:** Same command → PASS
- [ ] **Step 5:** Commit `feat(frontend): dashboard data hooks`; push

### Task 4: Admin dashboard page, KPI row, error handling

**Files:** Create `src/pages/admin/AdminDashboardPage.tsx`, `KpiRow.tsx`, `CardError.tsx`, `AdminDashboardPage.test.tsx`; modify `src/routes.tsx` (ADMIN index → `AdminDashboardPage`)

**Interfaces:**
- Consumes: `useMyDashboard`, `useFinanceDashboard`, Task 3 hooks, Task 1 formatters, `StatTile`, `Card`
- Produces: `CardError({ onRetry }: { onRetry: () => void })` — muted text "Couldn't load this." + secondary small `Button` "Try again"; used by Tasks 5–6. Page grid: KPI row `grid gap-4 sm:grid-cols-2 xl:grid-cols-4`; insights row `grid gap-4 lg:grid-cols-2`; today row `grid gap-4 lg:grid-cols-[460fr_636fr]`; rows separated by `gap-6`. Task 4 renders only the header and KPI row; Tasks 5 and 6 add their rows to the page.

Header: `<h1 className="text-[28px]">Dashboard</h1>` + subtitle from the table. KPI tiles show a pulse skeleton value while loading and "—" with a `CardError` under the row if the overview query fails.

- [ ] **Step 1: Write failing tests** (render `AdminDashboardPage` in `MemoryRouter` + `QueryClientProvider(retry: false)` with fetch stubbed per URL; fake time `vi.setSystemTime(new Date(2026, 11, 16, 10, 0))`)
  - heading "Dashboard"; text "Wednesday, 16 December 2026 · 37 fee accounts overdue"
  - KPIs: "Students" 412, "Active batches" 9, "Attendance, last 30 days" "86.4%", "Overdue fees" "₹3,10,000"
  - attendance `null` → tile shows "—"; overdue accounts 0 → subtitle is just the date
  - `/api/dashboard/me` returns 500 → "Couldn't load this." visible; clicking "Try again" calls the endpoint a second time
- [ ] **Step 2:** `npx vitest run src/pages/admin` → FAIL
- [ ] **Step 3:** Implement
- [ ] **Step 4:** Same → PASS; `npm test` all PASS
- [ ] **Step 5:** Commit `feat(frontend): admin dashboard header and KPI row`; push

### Task 5: Enrollments chart and lead pipeline cards

**Files:** Create `src/pages/admin/EnrollmentsCard.tsx`, `LeadPipelineCard.tsx`; extend `AdminDashboardPage.test.tsx`; modify `AdminDashboardPage.tsx`

Read the `dataviz` skill before writing the chart markup. Chart: plain flex bars (no chart library), plot height 200px, value label above each bar, month label below; bar height = `count / max * 100%` with `max = Math.max(1, …counts)`; current month `bg-accent-bright`, others `bg-line`; the bar group has `role="img"` and `aria-label` like `"Enrollments per month: Jul 52, Aug 61, …, Dec 88"`. Pipeline: label + count row, 8px track `bg-canvas` with fill `bg-ink-muted` (Converted fill `bg-accent-bright`), width animates with `transition-[width] duration-500 ease-out-soft`. Both cards use `Card` and show `CardError` on failure.

- [ ] **Step 1: Write failing tests**
  - chart `aria-label` equals `"Enrollments per month: Jul 52, Aug 61, Sep 58, Oct 73, Nov 80, Dec 88"`; subtitle "Last 6 months · 412 new students"; only the Dec bar has class `bg-accent-bright`
  - all-zero months → subtitle "Last 6 months · 0 new students", no `NaN` anywhere in `document.body.innerHTML`
  - reports endpoint 500 → enrollments card shows "Couldn't load this." while "Students" KPI still shows 412
  - pipeline: rows New 48, Contacted 31, Interested 20, Follow-up due 19, Converted 12 in that order; with LOST 10 the footnote reads "9% of leads converted" (12 / 140); empty `leadsByStatus` → EmptyState "No leads yet", no footnote
  - "Open" link points to `/admin/leads`
- [ ] **Step 2:** `npx vitest run src/pages/admin` → FAIL
- [ ] **Step 3:** Implement
- [ ] **Step 4:** Same → PASS
- [ ] **Step 5:** Commit `feat(frontend): enrollments chart and lead pipeline cards`; push

### Task 6: Today's classes and recent payments cards

**Files:** Create `src/pages/admin/TodaysClassesCard.tsx`, `RecentPaymentsCard.tsx`; extend `AdminDashboardPage.test.tsx`; modify `AdminDashboardPage.tsx`

Classes rows follow the Figma row (time column 47px, two-line text, badge right); time shown as `HH:mm` (first 5 chars of `startTime`). Payments use the existing `Table` with columns from the mapping table; `getRowKey` = `id`.

- [ ] **Step 1: Write failing tests** (system time Wednesday 2026-12-16 10:00)
  - classes: subtitle "2 sessions"; first row "09:30", "Java Full Stack · Batch 14", "Rahul Verma · Lab 2", badge "In progress"; second row badge "Upcoming"; no classes today → EmptyState "No classes today"; `room: null` → "· No room"
  - payments: row with "RCP-2412-0318" in a mono cell, "Ananya Reddy", "₹24,000", "Online", "Paid"; CANCELLED row shows "Cancelled"; subtitle "3 payments today" (and "1 payment today"); empty content → EmptyState "No payments yet"
  - "Timetable" link → `/admin/timetable`, "View all" → `/admin/fees`
- [ ] **Step 2:** `npx vitest run src/pages/admin` → FAIL
- [ ] **Step 3:** Implement
- [ ] **Step 4:** `npm test`, `npm run lint`, `npm run build` → all PASS
- [ ] **Step 5:** Commit `feat(frontend): today's classes and recent payments cards`; push

### Task 7: Check it in the browser against the real backend

- [ ] **Step 1:** Start the backend and `npm run dev` (restart if pages look unstyled — stale-server gotcha); sign in as `admin@lumiora.com`.
- [ ] **Step 2:** At 1440px: compare with the Figma frame layout (sidebar width, grouping, card order and proportions). At 375px: drawer opens/closes, cards stack, payments table scrolls sideways, long names truncate.
- [ ] **Step 3:** Network tab: exactly one `/api/dashboard/me` request even though the shell and the page both use it; no 4xx/5xx; no refresh storm.
- [ ] **Step 4:** Note anything that differs from Figma for the user to review (they have the Figma file open; the MCP screenshot was blocked).
- [ ] **Step 5:** Update memory (`frontend-build.md`) with where step 3 stopped.
