# Frontend Step 4c: Leads, Courses, Batches and Enrollments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task in the current session. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Take a person from first enquiry to enrolled student: counselors and admins work leads and convert them, and admins manage courses, batches and enrollments.

**Architecture:** Three pages replace placeholders, built from the 4b pieces (`useListParams`, `useForm`, `Dialog`, `ConfirmDialog`, `Pager`, `SearchBox`, `StackedCell`). Courses and batches are two linked pages under one menu entry. One new shared piece, `Lookup`, finds a student or batch by typing. Every change invalidates all queries.

**Tech Stack:** React 19, TypeScript 7, Tailwind v4 tokens, React Router 8, TanStack Query 5, Vitest + Testing Library. Backend task: Java, Spring Boot, JUnit.

**Spec:** `docs/superpowers/specs/2026-12-14-frontend-foundation-design.md`

## Global Constraints

- Work on `feature/frontend-admissions`, cut from `feature/frontend-users-organizations`. One commit per task, pushed. The user opens and merges the PR after the whole step is reported finished, and after the second 4b PR.
- No new entries in `package.json`. The only backend change is Task 7, and only if the user approves it.
- Design tokens only, never raw hex. Unfilled badges. Sentence case. JetBrains Mono for codes. Money through `formatInr`. Local dates through `localIsoDate`, never `toISOString()`.
- Tests first: watch each new test fail, then pass. Before each commit: all tests, lint and build pass.
- Edits send only changed fields. Passwords never go into a URL, a toast or the query cache.
- `docs/api/lumiora-role-accounts.postman_collection.json` stays out of commits.

## Who sees what

| Page | Admin | Counselor |
|---|---|---|
| `leads` | All leads, counselor column, filter and field | Own leads only; new ones are assigned to them; no counselor field |
| `courses`, `courses/batches` | Manage | View; active courses only |
| `enrollments` | Manage | Not in the menu |

Super admins have none of these pages in their menu, so `organizationId` is never sent.

## Backend rules the pages must follow

| Rule | Effect on the page |
|---|---|
| In an update `null` means "unchanged"; follow-up date, course and counselor cannot be cleared | Edit has no "none" choice once one is set |
| Follow-up and batch start dates cannot be in the past on create; an unchanged old follow-up date would be refused | Date inputs have `min`; edit sends only changes |
| `CONVERTED` is set only by convert; a converted lead accepts notes only | Status offers no "Converted"; a converted lead's dialog has only Notes |
| Convert refuses a lost lead, a lead without email, an email or phone that already has an account, and a batch of another course | Offered for open leads only; without email the dialog asks for one first; batches limited to the lead's course |
| Removing a lead cannot be undone, and its phone and email stay taken | Confirm text says both |
| `/leads/follow-ups` takes no filters | "Follow-ups due" is its own view, without the filter bar |
| Lead phone has 7-14 digits, a user's 7-15 | `phoneProblem(phone, max)` |
| Enrolling needs an active, upcoming or ongoing batch with a free seat, and an active student | Lookup lists only those batches; a full one is shown but cannot be chosen |
| The fee due date defaults to the batch start, which is past for a running batch, so the fee is overdue at once | Prefilled with the later of batch start and today |
| No fee account is made for a free course; a discount above the fee is refused | Shows fee, discount and what is left to pay; checks before sending |
| Dropping or cancelling an enrollment also cancels a fee with no payments; a fee with payments is kept | Confirm text says so |
| Batch status never changes by itself, and dashboards count `ONGOING` | Status is in the edit form with a hint |
| Batch code cannot change; capacity cannot go below enrolled students | Code is read-only on edit; the conflict message shows on the form |
| Batch `name` 150, `code` 50, `schedule` 100, `description` 500 are column limits without a helpful error | `maxLength` on the inputs |

## Review Focus

1. A due date default in the past makes a new student overdue on day one. (Task 5)
2. Picking a batch, then changing the search text and saving: the old batch must not be sent. (Task 4)
3. A conversion that fails after a double click: one request, the dialog stays open with the reason, nothing claims success. (Task 5)
4. Editing a lead whose follow-up date has passed, changing only the notes: saves. (Task 3)
5. More than 100 courses, trainers or counselors: the select says that the list is not complete. (Task 1)

## File Structure

| File (`frontend/src/`) | Responsibility |
|---|---|
| `api/{leads,courses,batches,enrollments}.ts` | Queries and mutations; `useFollowUpsDue` moves here from `api/counselor.ts` |
| `api/people.ts` | Active trainers, counselors and students for pickers |
| `components/ui/Lookup.tsx`, `components/ui/Textarea.tsx`, `components/ui/Tabs.tsx` | Shared pieces |
| `components/FeeFields.tsx`, `lib/feeTerms.ts` | Fee, discount and due date for convert and enroll |
| `lib/changedFields.ts` | `changedFields(before, after)`, replacing the two copies from 4b |
| `pages/courses/{CoursesPage,CourseFormDialog,BatchesPage,BatchFormDialog}.tsx` | Courses and batches |
| `pages/leads/{LeadsPage,LeadFormDialog,ConvertLeadDialog}.tsx`, `pages/leads/leadLabels.ts` | Leads |
| `pages/enrollments/{EnrollmentsPage,EnrollDialog}.tsx` | Enrollments |

---

### Task 1: Courses

**Files:** Create `api/courses.ts`, `components/ui/{Textarea,Tabs}.tsx`, `lib/changedFields.ts`, `pages/courses/{CoursesPage,CourseFormDialog}.tsx` and tests. Modify `api/{types,contract}.ts`, `routes.tsx`, the two 4b form dialogs (use `changedFields`).

**Interfaces (produces):**

```ts
type Course = { id: number; name: string; code: string; description: string | null; duration: string | null
  fee: number | null; active: boolean }
useCourses(params: { search: string; active: string; page: number })            // one page of 20
useCourseOptions(enabled?: boolean): { options: SelectOption[]; hint?: string }  // active, first 100
useCourse(id: number | null)
Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string; error?: string })
Tabs(props: { label: string; items: { to: string; label: string }[] })           // links, aria-current="page"
changedFields<T extends Record<string, string>>(before: T, after: T): Partial<T>
```

Decisions:
- Columns: Name (duration beneath, or "No duration"), Code, Fee, Status, Actions. Counselors see no Status, no Actions, no status filter.
- `hint` is "Showing the first 100. Ask for more if yours is missing." when `totalElements` exceeds 100; every `use...Options` hook shares this through one helper.
- Checks: name required, up to 150; code required, up to 50, capitals; fee required, `^\d{1,10}(\.\d{1,2})?$`, message "Enter an amount such as 35000"; 0 is allowed.
- Deactivate text: "It can't be chosen for new batches. Its existing batches and students stay as they are."

- [ ] **Step 1:** Write these tests and see them fail:
  - `lists courses with fee, code and status, and sends the filters`
  - `a counselor sees the list without actions, status or filter`
  - `creates a course with the fee as a number and the code in capitals`
  - `refuses "35,000" and "-1" as a fee and accepts 0`
  - `edit sends only what changed`
  - `deactivates after asking and shows a refusal in the dialog`
  - `says so when a select holds only the first 100`
  - `changedFields returns only differing keys`
- [ ] **Step 2:** Implement; route `courses` for `ADMIN` and `COUNSELOR`. Add `Course` to `contract.ts`.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): courses`.

### Task 2: Batches

**Files:** Create `api/batches.ts`, `api/people.ts`, `pages/courses/{BatchesPage,BatchFormDialog}.tsx` and tests. Modify `api/{types,contract}.ts`, `routes.tsx`.

**Interfaces:**
- Consumes: `useCourseOptions`, `Tabs`, `Textarea`, `changedFields`.
- Produces:

```ts
type Batch = { id: number; name: string; code: string; description: string | null; startDate: string; endDate: string
  schedule: string | null; startTime: string; endTime: string; capacity: number; enrolledCount: number
  availableSeats: number; status: BatchStatus; active: boolean; courseId: number; courseName: string
  trainerId: number | null; trainerName: string | null }
useBatches(params: { search: string; courseId: string; status: string; page: number })
useTrainerOptions(enabled?: boolean); useCounselorOptions(enabled?: boolean)   // GET /api/users?role=…&status=ACTIVE
batchStatusLabel: Record<BatchStatus, string>
```

Decisions:
- Route `courses/batches`, reached by the tabs "Courses" and "Batches"; the menu entry stays highlighted on both.
- Columns: Batch (course beneath), Code, Dates (time beneath), Trainer (`Not assigned`), Seats (`12 of 20`, plus "Full"), Status, Actions. For admins Seats links to `enrollments?batchId=<id>`.
- Status badges: Upcoming neutral, Ongoing success, Completed neutral, Cancelled danger; an inactive batch shows "Inactive" instead.
- Checks: end date not before start; end time after start; capacity a whole number from 1; course required. On edit the course is locked once students are enrolled, because their fees came from it. "Not assigned" as trainer sends `clearTrainer: true`.
- Status hint: "Set this to Ongoing when classes start. It doesn't change by itself."
- Deactivate text: "Nobody can be enrolled in it. Its N students stay enrolled."

- [ ] **Step 1:** Write these tests and see them fail:
  - `lists batches with dates, times, trainer and seats, and sends the filters`
  - `creates a batch with times as HH:mm and capacity as a number`
  - `refuses an end date before the start and an end time before the start time`
  - `edit locks code, and course once students are enrolled`
  - `choosing Not assigned sends clearTrainer`
  - `shows the capacity conflict and keeps what was typed`
  - `seats open the enrollments of that batch for an admin; a counselor sees plain text`
  - `both tabs keep the menu entry highlighted`
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): batches`.

### Task 3: Leads

**Files:** Create `api/leads.ts`, `pages/leads/{LeadsPage,LeadFormDialog}.tsx`, `pages/leads/leadLabels.ts` and tests. Modify `api/{types,contract}.ts`, `api/counselor.ts` (remove), `lib/contactRules.ts`, `components/dashboard/LeadPipelineCard.tsx` (use the labels), `pages/counselor/FollowUpsCard.tsx`, `routes.tsx`.

**Interfaces:**
- Consumes: `useCourseOptions`, `useCounselorOptions`, `changedFields`, `Textarea`.
- Produces: `Lead` with every field of `LeadResponse`; `useLeads(params)`, `useFollowUpsDue(page?: number, size?: number)`, `createLead`, `updateLead`, `removeLead(id: number)`; `leadStatusLabel: Record<LeadStatus, string>`, `leadSourceLabel: Record<LeadSource, string>`; `leadName(lead: Lead): string`; `isOpenLead(lead: Lead): boolean`.

Decisions:
- Views "All leads" and "Follow-ups due" as tabs, the second at `?view=due`; the counselor dashboard's follow-ups card links to it.
- Columns: Lead (phone beneath), Course (source beneath), Counselor (admin only, `Not assigned`), Follow-up (date, with badge "Overdue" or "Today" while open), Status, Actions (Convert for open leads, Edit, Remove).
- Filters: Search, Status, Source, Course, and Counselor for admins.
- Badges: New accent, Contacted and Interested and Follow-up neutral, Converted success, Lost danger.
- Form: first name, last name, phone, email ("Needed to convert this lead"), course, source, follow-up date, counselor (admin), notes. Edit adds Status; choosing Lost shows "Why was it lost?", required, up to 500.
- Remove text: "It disappears from every list and count. This can't be undone, and its phone number and email can't be used for a new lead."

- [ ] **Step 1:** Write these tests and see them fail:
  - `lists leads and sends every filter`
  - `a counselor sees no counselor column, filter or field`
  - `follow-ups due shows its own list without filters`
  - `marks an open lead overdue or due today, and a converted one neither`
  - `creates a lead, leaving out empty optional fields`
  - `refuses a 15 digit phone`
  - `changing only the notes of a lead with a past follow-up date sends only the notes`
  - `marking a lead lost needs a reason and sends it`
  - `a lost lead can be reopened; Converted is never offered`
  - `a converted lead offers only its notes`
  - `removing warns that it can't be undone`
- [ ] **Step 2:** Implement; route `leads` for `ADMIN` and `COUNSELOR`.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): leads`.

### Task 4: Lookup

**Files:** Create `components/ui/Lookup.tsx` and its test. Modify `components/ui/index.ts`, `pages/Gallery.tsx`.

**Interfaces (produces):**

```ts
type LookupOption = { value: string; label: string; detail?: string; disabled?: boolean }
Lookup(props: { label: string; placeholder?: string; hint?: string; error?: string
  selected: LookupOption | null; onSelect: (option: LookupOption | null) => void
  useOptions: (search: string) => { options: LookupOption[]; total: number; isPending: boolean; isError: boolean } })
```

Decisions:
- An ARIA combobox: arrow keys move, Enter picks without submitting the form, Escape closes the list and not the dialog. The first 8 matches are listed, then "N more. Keep typing to narrow the list."
- The list is drawn in the flow of the form, not floating, because a dialog scrolls and would cut it off.
- Search waits 300 ms. Editing the text after a choice clears the choice.

- [ ] **Step 1:** Write these tests and see them fail:
  - `finds by typing after a pause and picks with the keyboard`
  - `Enter picks without submitting the form`
  - `Escape closes the list but not the dialog`
  - `changing the text clears the choice`
  - `a disabled option can't be picked`
  - `says when nothing matches, when more exist and when loading failed`
- [ ] **Step 2:** Implement and add it to the Gallery.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): lookup field`.

### Task 5: Convert a lead

**Files:** Create `components/FeeFields.tsx`, `lib/feeTerms.ts`, `pages/leads/ConvertLeadDialog.tsx` and tests. Modify `api/{leads,batches}.ts`, `pages/leads/LeadsPage.tsx`.

**Interfaces:**
- Consumes: `Lookup`, `useCourse`, `PasswordInput`, `useForm`.
- Produces:

```ts
useOpenBatchOptions(search: string, courseId?: number)     // active, UPCOMING or ONGOING; full ones disabled
defaultDueDate(batchStart: string, today: Date): string     // the later of the two, 'YYYY-MM-DD'
discountProblem(discount: string, fee: number): string | undefined
FeeFields(props: { fee: number | null; createFee: boolean; onCreateFee: (on: boolean) => void
  discount: FieldProps; dueDate: FieldProps })              // FieldProps = what useForm's field() returns
```

Decisions:
- `GET /api/batches` takes one status, so the options come from two requests, `UPCOMING` and `ONGOING`, merged and sorted by start date. Option detail: "Java Full Stack · starts 5 Jan 2027 · 8 seats left".
- The dialog says that the lead's email becomes the login. Fields: batch, initial password, fee fields, "Send a welcome email" (on).
- Without an email the dialog holds one email field and "Save and continue", which updates the lead first.
- Fee line: "Course fee ₹35,000 · to pay ₹30,000". For a free course: "This course is free, so no fee account is created."
- After success: toast "Test Lead is now a student in Test Batch".

- [ ] **Step 1:** Write these tests and see them fail:
  - `defaultDueDate`: start `2027-01-05`, today 26 Dec 2026 gives `2027-01-05`; start `2026-11-01` gives `2026-12-26`
  - `offers open batches of the lead's course only, with full ones disabled`
  - `converts with the batch, password, discount and due date`
  - `turning the fee off sends createFeeAccount false and no discount or due date`
  - `refuses a discount above the course fee`
  - `asks for a missing email first, saves it, then continues`
  - `a double click sends one request, and a refusal keeps the dialog open`
  - `the password appears in the request body only`
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): convert a lead to a student`.

### Task 6: Enrollments

**Files:** Create `api/enrollments.ts`, `pages/enrollments/{EnrollmentsPage,EnrollDialog}.tsx` and tests. Modify `api/{people,types,contract}.ts`, `routes.tsx`.

**Interfaces:**
- Consumes: `Lookup`, `useOpenBatchOptions`, `FeeFields`, `ConfirmDialog`.
- Produces: `Enrollment` type; `useEnrollments(params: { batchId: string; status: string; page: number })`, `enroll(body)`, `setEnrollmentStatus(id: number, status: 'COMPLETED' | 'DROPPED')`, `cancelEnrollment(id: number)`; `useStudentOptions(search: string)` from `GET /api/students?status=ACTIVE`.

Decisions:
- Columns: Student (email beneath), Batch (course beneath), Enrolled on, Status, Actions.
- Filters: Status, and Batch through a `Lookup` over all batches. The backend has no text search for enrollments. A batch from the URL shows its name, read with `GET /api/batches/{id}`.
- Actions for `ENROLLED` rows, in a dialog like the users page: "Mark as completed", "Mark as dropped", "Cancel enrollment". Other rows have none; enrolling the student again is done with "Enroll student".
- Drop and cancel text: "The seat becomes free. If nothing has been paid, the fee is cancelled too; a fee with payments is kept."
- Badges: Enrolled success, Completed neutral, Dropped warning, Cancelled danger.

- [ ] **Step 1:** Write these tests and see them fail:
  - `lists enrollments and sends the filters`
  - `opened for a batch, it names that batch and can be cleared`
  - `enrolls a student with fee, discount and due date`
  - `needs a student and a batch before sending`
  - `shows "Student is already enrolled in this batch" and keeps the choices`
  - `offers actions for enrolled students only`
  - `cancelling explains what happens to the fee, then refreshes`
  - `a counselor cannot open /admin/enrollments`
- [ ] **Step 2:** Implement; route `enrollments` for `ADMIN`.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): enrollments`.

### Task 7: Backend fix for re-enrolling (only if the user approves)

**The bug:** cancelling an unpaid enrollment cancels its fee account. Enrolling the same student in the same batch again reuses the enrollment, finds that a fee account exists and leaves it cancelled. It then cannot be edited, replaced or paid, so the student is never charged.

**Files (`backend/src/`):** Modify `main/java/com/lumiora/fee/entity/FeeAccount.java`, `main/java/com/lumiora/fee/service/FeeService.java` and its implementation, `main/java/com/lumiora/enrollment/service/impl/EnrollmentServiceImpl.java`. Test `test/java/com/lumiora/unit/FeeAccountTest.java` and a new integration test beside the existing ones.

**Interfaces (produces):** `FeeAccount.reopen(BigDecimal totalAmount, BigDecimal discountAmount, LocalDate dueDate)`: sets the new terms, `active = true`, status `PENDING`, then `recalculate()`. It throws `IllegalStateException` unless the account is cancelled.

- [ ] **Step 1:** Write these tests and see them fail: `reopen_restoresACancelledAccountWithNewTerms`, `reopen_refusesAnAccountThatIsNotCancelled`, and the integration test `reEnrollingAfterCancel_chargesTheStudentAgain`, which cancels, enrolls again with a discount and expects one fee account, `PENDING`, with the new balance.
- [ ] **Step 2:** In `enroll`, when a fee is wanted and a cancelled account exists, reopen it with the same checks as `createForEnrollment` (discount not above the total, audit entry, notification).
- [ ] **Step 3:** Run `./mvnw test` in `backend/`; expect no failures. Commit `fix(backend): charge the fee again when a student re-enrolls`.

If it is not approved, the Enroll dialog keeps working and the gap is named in the final report.

### Task 8: Browser check

- [ ] **Step 1:** As `test.admin@` and `test.counselor@lumiora.com` in Chrome at 390, 1280 and 1440 px: every page, filter, tab and dialog. Check for cut-off text, sideways page scroll, console errors, failed requests, and `Lookup` by keyboard.
- [ ] **Step 2:** If the user approved the test data: create "Test Course" (₹10,000) and "Test Batch B" (2 seats, starting today) in Lumiora Institute; create "Test Lead Three" and convert it; enroll "Test Student" in "Test Batch B", which fills it; see a third enrollment refused; cancel the enrollment, and if Task 7 is in, enroll again and see the fee return. Mark "Test Lead Two" lost, then reopen it. Existing records that are not named "Test" stay untouched.
- [ ] **Step 3:** Fix findings, each with a failing test first, and commit `fix(frontend): admissions browser findings`.
- [ ] **Step 4:** Review the whole branch against Review Focus, and hand over for the PR.

## Left out on purpose

- A lead's history of contacts: the backend keeps one notes field.
- Importing leads from a file, and assigning many at once: no endpoints.
- Student and trainer profiles (guardian, address, qualifications): endpoints exist, but no menu entry; best placed with the profile page suggested for 4e.
