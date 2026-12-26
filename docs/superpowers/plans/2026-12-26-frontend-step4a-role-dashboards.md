# Frontend step 4a: dashboards for the other five roles — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (the user wants in-session work, no subagents). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trainer, Student, Counselor, Accountant and Super Admin each land on a real dashboard fed by live backend data, replacing the "coming in a later step" placeholder.

**Architecture:** The reusable parts of the Admin dashboard move to `src/components/dashboard/` and take their data as props. Each role gets one page built from those parts. Counters come from `GET /api/dashboard/me`, which the shell already loads. Each list card has its own TanStack Query hook, so one failing endpoint breaks only its own card.

**Tech Stack:** as step 3 (React 19, React Router v8, TanStack Query v5, Tailwind v4 tokens, Vitest + Testing Library). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-14-frontend-foundation-design.md` (step 4, first half)

**Branch:** `feature/frontend-role-dashboards`, which starts at the tip of `feature/frontend-shell`. The step 3 pull request must merge first.

## Global Constraints

- Everything under "Global Constraints" in `2026-12-16-frontend-step3-shell-admin-dashboard.md` still applies: token classes only, unfilled badges, sentence-case tables, "Dashboard" as page title (no greeting), one accent per chart, INR without decimals, local dates and never `toISOString()`.
- These five screens have no Figma design. They reuse the Admin dashboard's cards, spacing and grid.
- Two-card rows are `grid gap-4 lg:grid-cols-2`. A card holding a `Table` takes a full row, so nothing is cut off at 1280px.
- List cards show at most 5 rows. The subtitle gives the full count.
- API types stay hand-written for 4a. Generating them from OpenAPI moves to 4b, when the module pages need many more of them.
- No backend changes.

## What each dashboard shows (checked against backend code and live replies)

`me` = `GET /api/dashboard/me`. Page subtitle is always `longDate(now)`, plus the extra part listed, joined with ` · `.

**Trainer** (`me.trainer`) — subtitle extra: `"2 batches need attendance"` / `"1 batch needs attendance"`, dropped at 0

| Element | Source | Rule |
|---|---|---|
| KPI "Current and upcoming batches" | `activeBatches` | counts UPCOMING and ONGOING, so not labelled "Active" as on Admin |
| KPI "Students" / "Upcoming exams" / "Submissions to grade" | `students` / `upcomingExams` / `submissionsToGrade` | |
| Today's classes → `timetable` | `todaysClasses` | title `batchName`; detail `topic · room`, topic dropped when null, `No room` when null |
| Attendance to mark → `attendance` | `attendancePendingToday` | batch names; subtitle `"Running batches with nothing recorded today"`; empty: `"Attendance is up to date"` |
| Upcoming exams → `exams` | `GET /api/exams/me` | see shared rule below |

**Student** (`me.student`) — subtitle extra: `"Next fee due 31 Jan 2027"`, or `"Fee overdue since 31 Jan 2027"` when `nextFeeDueDate` is before today; dropped when null

| Element | Source | Rule |
|---|---|---|
| KPI "Attendance" | `attendance.attendancePercentage` | `"—"` when `totalSessions` is 0 (backend sends 0) |
| KPI "Fees to pay" / "Upcoming exams" / "Assignments to submit" | `outstandingFees` (INR) / `upcomingExams` / `pendingAssignments` | |
| Today's classes → `timetable` | `GET /api/timetable/me` | today's active entries, without batches whose `batchStatus` is COMPLETED or CANCELLED; row text as on Admin |
| Assignments to submit → `assignments` | `GET /api/assignments/me` minus `GET /api/assignment-submissions/me` | keep `status === 'OPEN'` with no submission for the same `assignmentId` (the reply holds only active ones); due date first; badge `Overdue` danger / `Due today` warning / none |
| Upcoming exams → `exams` | `GET /api/exams/me` | see shared rule below |
| No active enrollment | `activeEnrollments === 0` | the three cards are replaced by one empty state: `"No active enrollment"`, `"Your classes, assignments and exams appear here once your institute enrolls you."`; their endpoints are not called |

**Counselor** (`me.counselor`, only the counselor's own leads) — subtitle extra: `"3 follow-ups due"` / `"1 follow-up due"`, dropped at 0

| Element | Source | Rule |
|---|---|---|
| KPI "Leads" / "New leads" / "Follow-ups due" | `totalLeads` / `byStatus.NEW` / `followUpsDue` | |
| KPI "Conversion rate" | `conversionRate` | share of closed leads; `"—"` when CONVERTED + LOST is 0 (backend sends 0) |
| Follow-ups due → `leads` | `GET /api/leads/follow-ups?size=5` | full name; `courseName ?? 'No course chosen'` and phone; badge `Today` warning or `Overdue` danger from `followUpDate`; empty: `"No follow-ups due"` |
| Lead pipeline → `leads` | `byStatus` | shared card, subtitle `"Your leads"`, without the "% of leads converted" footnote: it divides by all leads and would contradict the KPI |

**Accountant** (`GET /api/dashboard/finance`) — subtitle extra: `"37 fee accounts overdue"`, as on Admin

| Element | Source | Rule |
|---|---|---|
| KPI "Collected this month" | `monthlyCollections` entry for this year and month | ₹0 when there is no entry |
| KPI "Collected in total" / "Still to collect" / "Overdue fees" | `summary.totalPaid` / `totalBalance` / `overdueAmount` | INR |
| Collections chart | `monthlyCollections` | last 6 calendar months; the backend leaves out months with no payments, so fill them with 0; subtitle `"Last 6 months · ₹43,000"` |
| Overdue fees → `fees` | `GET /api/fees?overdue=true&size=5` | student; `batchName · due 31 Jan 2027`; balance on the right; subtitle `"{totalElements} fee accounts"`; empty: `"No overdue fees"` |
| Recent payments → `fees` | as on Admin | full-width row |

**Super Admin** (`me.admin`, whole platform)

| Element | Source | Rule |
|---|---|---|
| KPI "Active organizations" / "Students" / "Trainers" | `totalOrganizations` / `totalStudents` / `totalTrainers` | the first counts active ones only, while the table lists all |
| KPI "Fees collected" | `finance.summary.totalPaid` | INR |
| Enrollments chart | `useEnrollmentTrend` | same card as Admin; the backend returns platform totals for this role |
| Recent activity → `audit-log` | `GET /api/audit-logs?size=5` | `"{action label} · {entityType}"`; actor email (`Unknown user` when null) and `26 Dec, 10:53` |
| Organizations → `organizations` | `GET /api/organizations` (plain list, not paged) | table: Name, Code (mono), Status `Active` success / `Inactive` neutral; first 5; subtitle `"3 organizations"` |

**Upcoming exams rule (Trainer, Student):** keep `active && status === 'SCHEDULED' && examDate >= today`, matching the backend's counter; earliest first; row: exam name, `batchName`, `31 Dec 2026`; empty: `"No upcoming exams"`.

**Menu counts:** the Counselor's Leads entry shows `byStatus.NEW` and the Accountant's Fees entry shows overdue accounts, as Admin already does.

**For the user to confirm:** the pipeline stage "Follow-up due" (Figma wording) becomes "Follow-up" on both the Admin and Counselor dashboards. It counts leads *in that stage*, whatever their date, so next to the new "Follow-ups due" figure the same words would show two different numbers.

**Left out:** payment-method split, lead sources and certificate count (they belong on the 4c–4e module pages); buttons that change data (nothing to open until those pages exist).

## Review Focus

- A brand-new user (every counter 0, every list empty, as the test accounts are today): empty states and "—", never `0.0%` or `NaN`. → Tasks 2–6
- One list endpoint fails while `me` succeeds: only that card shows "Couldn't load this." with a retry. → Tasks 2–6
- A collection gap or year change (payments in Nov and Jan, none in Dec): months stay in order and December shows ₹0. → Task 5
- An assignment already submitted must not still be listed as to submit, and one due at 23:59 today is "Due today", not "Overdue". → Task 3
- Date-only strings must not shift a day in any time zone: `'2027-01-31'` is always `31 Jan 2027`. → Task 1

---

## File structure

```
frontend/src/
  components/dashboard/       # moved from pages/admin, made role-neutral
    CardError.tsx CardLink.tsx     # moved unchanged
    BarChart.tsx                   # bars extracted from EnrollmentsCard
    KpiGrid.tsx                    # tile grid, skeletons and error line from KpiRow
    ClassList.tsx                  # rows and badges from TodaysClassesCard
    EnrollmentsCard.tsx LeadPipelineCard.tsx RecentPaymentsCard.tsx
    UpcomingExamsCard.tsx          # Trainer and Student
    ListRow.tsx                    # title, detail, right-hand slot
  api/dashboard.ts            # existing hooks + changes in Task 1
  api/trainer.ts student.ts counselor.ts accountant.ts superAdmin.ts   # hooks per role
  pages/{trainer,student,counselor,accountant,superAdmin}/<Role>DashboardPage.tsx (+ .test.tsx)
  pages/admin/*               # keeps the page, KpiRow and TodaysClassesCard, built on the shared parts
  pages/RoleHomePage.tsx      # deleted in Task 6
```

All paths below are relative to `frontend/src/`. Every task ends with these checks, run in parallel: `npx vitest run --shard=1/2 --maxWorkers=2`, `npx vitest run --shard=2/2 --maxWorkers=2`, and `npm run lint && npm run build`. All must exit 0. Then commit and push.

---

### Task 1: Shared dashboard parts

**Files:** Create `components/dashboard/*` except `UpcomingExamsCard`; modify `pages/admin/*`, `lib/format.ts`, `api/types.ts`, `api/dashboard.ts`, `shell/nav.ts`, `routes.tsx`; test `lib/format.test.ts`, `components/dashboard/BarChart.test.tsx`, `shell/AppShell.test.tsx`

**Interfaces — Produces:**
- `BarChart({ label, bars }: { label: string; bars: { label: string; value: number; display: string; current: boolean }[] })`: `role="img"`, accessible name `"{label}: Jul 52, Aug 61"` built from `display`
- `KpiGrid({ tiles, onRetry }: { tiles: { label: string; value: ReactNode | undefined; pending: boolean }[]; onRetry?: () => void })`: skeleton while pending, `—` when undefined; the error line appears only when `onRetry` is passed
- `ClassList({ items, now }: { items: ClassItem[]; now: Date })`, `ClassItem = { id: string | number; startTime: string; endTime: string; title: string; detail: string }`; includes the `"No classes today"` empty state
- `ListRow({ title, detail, children }: { title: string; detail: string; children?: ReactNode })`: an `<li>` that truncates its text
- `LeadPipelineCard({ leads, subtitle, to, showConverted, query })`: `leads?: Partial<Record<LeadStatus, number>>`, `showConverted?: boolean`, `query: { isPending: boolean; isError: boolean; refetch: () => unknown }`
- `RecentPaymentsCard({ today, to }: { today: Date; to: string })`; `EnrollmentsCard({ today }: { today: Date })`
- `parseIsoDate(iso: string): Date` (local midnight from the first 10 characters); `shortDate(iso: string): string` → `'31 Jan 2027'`; `shortDateTime(iso: string): string` → `'26 Dec, 10:53'`; `countLabel(n: number, one: string, many: string): string` → `'1 batch'`. Month names in `en-US`, as `monthRanges` does, because `en-GB` writes "Sept".
- `RoleDashboard` gains `accountant: FinanceSummary | null`, `counselor: LeadStats | null`, `trainer: TrainerDashboard | null`, `student: StudentDashboard | null`; `FinanceDashboard` gains `monthlyCollections: { year: number; month: number; amount: number }[]`. Field names exactly as in the backend's `RoleDashboardResponse`, `LeadStatsResponse` and `AttendanceSummaryResponse`.
- `classStatus` accepts `Pick<TimetableEntry, 'startTime' | 'endTime'>`
- `routes.tsx`: `const dashboards: Partial<Record<Role, ComponentType>>`, falling back to `RoleHomePage`

- [ ] **Step 1: Write failing tests**
  - `shortDate('2027-01-31')` → `'31 Jan 2027'`; `shortDate('2026-09-01')` → `'1 Sep 2026'`; `parseIsoDate('2027-01-31').getDate()` → `31` with hours `0`
  - `shortDateTime('2026-12-26T10:53:12.802565')` → `'26 Dec, 10:53'`
  - `countLabel(1, 'batch', 'batches')` → `'1 batch'`; `countLabel(0, …)` → `'0 batches'`
  - BarChart: name is `'Collections: Nov ₹0, Dec ₹500'`; exactly one `.bg-accent-bright`; all-zero bars render without `NaN`
  - Shell: a Counselor with `byStatus.NEW = 4` sees 4 beside Leads; an Accountant with `overdueFeeAccounts = 2` sees 2 beside Fees & payments; a Trainer's shell never requests `/api/dashboard/finance`
  - Admin pipeline test: the stage text changes from `'Follow-up due19'` to `'Follow-up19'`
- [ ] **Step 2:** `npx vitest run src/lib src/components/dashboard src/shell src/pages/admin` → the new tests FAIL
- [ ] **Step 3:** Move and extract the parts. The Admin page must look the same apart from the stage label, and its other existing tests must pass unedited.
- [ ] **Step 4:** All checks pass. Commit `refactor(frontend): shared dashboard parts for every role`

### Task 2: Trainer dashboard

**Files:** Create `api/trainer.ts`, `components/dashboard/UpcomingExamsCard.tsx`, `pages/trainer/TrainerDashboardPage.tsx` and its test; modify `routes.tsx`, `api/types.ts`

**Interfaces — Consumes:** `KpiGrid`, `ClassList`, `ListRow`, `CardLink`, `CardError`, `shortDate`, `countLabel`
**Produces:** `useUpcomingExams(today: Date)` in `api/dashboard.ts`, returning `Exam[]` filtered and sorted by the shared rule; `UpcomingExamsCard({ today, to }: { today: Date; to: string })`; `Exam = { id, name, examDate, status, active, batchName }`

- [ ] **Step 1: Write failing tests** (clock fixed at 2026-12-16 10:00, as in the Admin tests)
  - KPIs `2`, `34`, `1`, `7` appear under their labels; subtitle is `'Wednesday, 16 December 2026 · 1 batch needs attendance'`
  - Classes: 09:30–11:00 shows `In progress`; a null topic and room shows `No room` only
  - Attendance card lists `Batch 14`; with an empty list it shows `Attendance is up to date` and the subtitle is only the date
  - Exams: given yesterday's, a CANCELLED one, 20 Dec and 18 Dec, exactly two rows appear, 18 Dec first
  - `/api/exams/me` returns 500: only that card shows `Couldn't load this.`, and the KPIs still render
  - Links go to `/trainer/timetable`, `/trainer/attendance`, `/trainer/exams`
- [ ] **Step 2:** `npx vitest run src/pages/trainer` → FAIL
- [ ] **Step 3:** Build the page. Rows: KPIs; classes + attendance; exams.
- [ ] **Step 4:** All checks pass. Commit `feat(frontend): trainer dashboard`

### Task 3: Student dashboard

**Files:** Create `api/student.ts`, `pages/student/StudentDashboardPage.tsx` and its test; modify `routes.tsx`, `api/types.ts`

**Interfaces — Consumes:** Task 1 parts, `UpcomingExamsCard`
**Produces:** `useMyClassesToday(now: Date)`; `useAssignmentsToSubmit()`, returning `Assignment[]`; `dueState(dueDate: string, now: Date): 'overdue' | 'today' | 'later'`

- [ ] **Step 1: Write failing tests**
  - `dueState` at 2026-12-16 10:00: `'2026-12-16T23:59:00'` → `'today'`; `'2026-12-16T09:00:00'` → `'overdue'`; `'2026-12-17T00:00:00'` → `'later'`
  - KPIs show `86.4%`, `₹18,000`, `1`, `2`; with `totalSessions: 0` attendance shows `—`
  - Subtitle: `… · Next fee due 31 Jan 2027`; for `2026-12-01`, `… · Fee overdue since 1 Dec 2026`; for null, only the date
  - Assignments: of an open one, a submitted one and a CLOSED one, only the open one is listed
  - An entry from a COMPLETED batch is not listed in today's classes
  - `activeEnrollments: 0`: shows `No active enrollment`, and none of the timetable, assignments or exams endpoints is requested
  - `/api/assignment-submissions/me` returns 500: the assignments card shows the error instead of listing submitted work as unsubmitted
- [ ] **Step 2:** `npx vitest run src/pages/student` → FAIL
- [ ] **Step 3:** Build the page. Rows: KPIs; classes + assignments; exams.
- [ ] **Step 4:** All checks pass. Commit `feat(frontend): student dashboard`

### Task 4: Counselor dashboard

**Files:** Create `api/counselor.ts`, `pages/counselor/CounselorDashboardPage.tsx` and its test; modify `routes.tsx`, `api/types.ts`

**Interfaces — Consumes:** Task 1 parts
**Produces:** `useFollowUpsDue()`, returning `PageResponse<Lead>`; `Lead = { id, firstName, lastName, phone, courseName, followUpDate, status }`

- [ ] **Step 1: Write failing tests**
  - KPIs `40`, `6`, `3`, `62.5%`; with no CONVERTED or LOST leads the rate shows `—`
  - Follow-ups: `2026-12-16` shows `Today`; `2026-12-10` shows `Overdue`; a null last name shows `Asha`, not `Asha null`; a null course shows `No course chosen`
  - The pipeline shows `Your leads` and no `of leads converted` text
  - No leads: `No follow-ups due` and `No leads yet`; follow-ups returning 500 breaks only that card
  - Links go to `/counselor/leads`
- [ ] **Step 2:** `npx vitest run src/pages/counselor` → FAIL
- [ ] **Step 3:** Build the page. Rows: KPIs; follow-ups + pipeline.
- [ ] **Step 4:** All checks pass. Commit `feat(frontend): counselor dashboard`

### Task 5: Accountant dashboard

**Files:** Create `api/accountant.ts`, `pages/accountant/AccountantDashboardPage.tsx` and its test; modify `routes.tsx`, `api/types.ts`

**Interfaces — Consumes:** Task 1 parts, `useFinanceDashboard`
**Produces:** `collectionTrend(monthly: { year: number; month: number; amount: number }[], today: Date): { label: string; amount: number; current: boolean }[]`, always 6 long and oldest first; `useOverdueFees()`, returning `PageResponse<FeeAccount>`; `FeeAccount = { id, studentName, batchName, dueDate, balanceAmount }`

- [ ] **Step 1: Write failing tests**
  - `collectionTrend([{2026,11,300},{2027,1,500}], new Date(2027, 0, 10))` → labels `Aug Sep Oct Nov Dec Jan`, amounts `0 0 0 300 0 500`, only `Jan` current
  - KPIs: `₹0` this month when December has no entry; then `₹43,000`, `₹18,000`, `₹0`
  - Chart subtitle is `Last 6 months · ₹43,000`
  - Overdue card: `Ananya Reddy`, `Batch 14 · due 1 Dec 2026`, `₹12,000`; empty shows `No overdue fees`
  - Fees returning 500 breaks only that card; links go to `/accountant/fees`
- [ ] **Step 2:** `npx vitest run src/pages/accountant` → FAIL
- [ ] **Step 3:** Build the page. Rows: KPIs; chart + overdue; payments at full width.
- [ ] **Step 4:** All checks pass. Commit `feat(frontend): accountant dashboard`

### Task 6: Super Admin dashboard

**Files:** Create `api/superAdmin.ts`, `pages/superAdmin/SuperAdminDashboardPage.tsx` and its test; modify `routes.tsx` (`dashboards` becomes a full `Record<Role, ComponentType>`), `api/types.ts`; delete `pages/RoleHomePage.tsx`

**Interfaces — Consumes:** Task 1 parts
**Produces:** `useOrganizations()`, returning `Organization[]`; `useRecentActivity()`, returning `AuditEntry[]`; `actionLabel: Record<AuditAction, string>`: Created, Updated, Deleted, Signed in, Signed out, Viewed, Downloaded, Uploaded, Payment, Status changed, Exported, Failed sign-in, Password changed, Password reset, Lead converted

- [ ] **Step 1: Write failing tests**
  - KPIs `3`, `7`, `3`, `₹43,000`
  - Activity: `Signed in · User` with `admin@lumiora.com · 26 Dec, 10:53`; a null actor shows `Unknown user`; an action missing from the map shows its raw name instead of crashing
  - Organizations: 6 in the reply gives 5 rows and `6 organizations`; an inactive one shows `Inactive`
  - Audit log returning 500 breaks only that card; links go to `/super-admin/organizations` and `/super-admin/audit-log`
- [ ] **Step 2:** `npx vitest run src/pages/superAdmin` → FAIL
- [ ] **Step 3:** Build the page. Rows: KPIs; enrollments + activity; organizations at full width.
- [ ] **Step 4:** `grep -rn RoleHomePage src` finds nothing. All checks pass. Commit `feat(frontend): super admin dashboard`

### Task 7: Check it in the browser

The test accounts have no batches, leads or assignments, so their dashboards would be empty. This task adds sample data to the **local** database through the API, in Lumiora Institute, with every name starting `Test`.

- [ ] **Step 1:** Check the empty state first: sign in as each `test.*` user and take a screenshot.
- [ ] **Step 2:** As `test.admin@lumiora.com`, create one batch starting today and taught by the test trainer, enroll the test student, then add a timetable entry for today, one exam, two assignments (one due today), one fee account with a past due date, and two leads for the test counselor (one with a follow-up today, one new). The backend rejects past follow-up dates, so the "Overdue" lead badge is covered by unit tests only. Leave existing records alone and list what was created.
- [ ] **Step 3:** For all five roles at 1280px, 1440px and 390px: no cut-off text in tables, no sideways page scroll, no console errors, no failed requests, and each counter agrees with the list beside it. The Super Admin signs in by themselves unless they agree otherwise.
- [ ] **Step 4:** Recheck the Admin dashboard, since its parts moved in Task 1.
- [ ] **Step 5:** Fix what turns up, each with a test, and push. The user opens the pull request.
