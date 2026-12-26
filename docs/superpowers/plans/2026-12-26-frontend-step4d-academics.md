# Frontend Step 4d: Academics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task in the current session. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Run teaching in the app: timetable, attendance, exams and results, assignments, materials and certificates, for admins, trainers and students. Full-name search is fixed first.

**Architecture:** Two small backend changes come first. The six modules reuse the 4b/4c pieces (`useForm`, `Dialog`, `ConfirmDialog`, `ActiveDialog`, `Lookup`, `PagedList`, `useListParams`, `changedFields`). The backend returns timetable, exams, assignments, materials and certificates as whole lists, so those pages filter in the browser. Attendance and results are entered on a sheet: one row per student, saved together.

**Tech Stack:** React 19, TypeScript 7, Tailwind v4 tokens, React Router 8, TanStack Query 5, Vitest + Testing Library. Backend tasks: Java, Spring Boot, JUnit, MySQL.

**Spec:** `docs/superpowers/specs/2026-12-14-frontend-foundation-design.md`

## Global Constraints

- Work on `feature/frontend-academics`, cut from `feature/frontend-admissions`, so commit `22dd653` (batch table widths) that missed PR #9 goes in too. One commit per task, pushed. The user opens and merges the PR after the whole step is reported finished.
- No new entries in `package.json`. Backend changes are only Task 1 and, if approved, Task 2.
- Design tokens only, never raw hex. Unfilled badges. Sentence case. JetBrains Mono for certificate numbers and codes. Local dates through `localIsoDate`, never `toISOString()`.
- Tests first: watch each new test fail, then pass. Before each commit: all tests, lint and build pass.
- `organizationId` in request bodies is always the signed-in user's own.
- `docs/api/lumiora-role-accounts.postman_collection.json` stays out of commits.

## Who sees what

| Page | Admin | Trainer | Student |
|---|---|---|---|
| `timetable` | All classes; add, edit, remove, restore | Own classes | Own classes |
| `attendance` | Sheet for any batch | Sheet for own batches | Own record and percentage |
| `exams` | Manage exams, enter results | Enter results for own batches | Own exams and results |
| `assignments` | Not in the menu | Manage and grade | Submit, see marks and feedback |
| `materials` | Not in the menu | Manage for own batches | Open |
| `certificates` | Issue, revoke, download | Not in the menu | Download own |
| `/verify/:number` | Public, no sign-in | | |

## Backend rules the pages must follow

| Rule | Effect on the page |
|---|---|
| These modules answer 400 with a plain message for most refusals | The message shows on the form; `useSubmit` already does this |
| A timetable update replaces room, topic and notes; `null` clears them | Edit sends the whole class, not only changes |
| A class clashes when the batch, its trainer or the room is busy at that time | The refusal shows on the form and nothing typed is lost |
| Removed classes stay in the admin's list as inactive | "Restore" sends the class with `active: true`; it can be refused as a clash |
| Attendance: not in the future, only between batch start and end, enrolled students only | Date field has `min` and `max`; a batch that has not started says when it does |
| Saving attendance replaces the remark of every student sent | Remarks are always sent along |
| Each new "Absent" notifies the student | Only rows with a status that differ from what is stored are sent |
| The sheet (`GET /api/attendance/batch/{id}/sheet?date=`) lists enrolled students; trainers cannot read `/api/enrollments` or `/api/students` | It is also the student list for entering results |
| Only admins create and edit exams, although the security rule lets trainers through | Trainers get no such buttons |
| Percentage and grade are worked out when marks are saved, and not again when an exam's maximum changes | Maximum marks and batch are locked once an exam has results |
| A result can exist once per student and exam. Removing hides it, and a second create is refused | Marks for a removed result are sent as an update with `active: true` |
| A new result emails the student at once | The page says so before the first save |
| Assignments and submissions hold links, not files. Assignment and submission links are not checked by the backend | The forms accept only http and https; `ExternalLink` never renders another kind |
| A submission can be replaced until it is graded or the assignment is closed; after the due time it counts as late | Buttons and texts follow this |
| Removing an assignment or material cannot be undone | Confirm text says so |
| Trainers also see course-wide materials but may not change them | No actions on rows without a batch |
| A certificate needs a completed enrollment and can be issued once per enrollment, even after revoking | Revoke text says so |
| Certificate PDFs need the access token and point to `<frontend>/verify/<number>` | Downloaded through the API client; `/verify/:number` is built |

## Review Focus

1. A trainer marks half a sheet, then changes the date: the marks must not vanish without a question or land on the new date. (Task 4)
2. Saving 20 results where the 7th is refused: the first 6 stay saved, the 7th shows why, and saving again does not send the first 6. (Task 6)
3. A submission link like `javascript:...` opened by a trainer: must not be clickable. (Task 7)
4. A PDF download after 15 minutes, with an expired access token: refreshes the session and still downloads. (Task 9)
5. Attendance around midnight or late in the evening: "today" is the local day. (Task 4)

## File Structure

| File (`frontend/src/`) | Responsibility |
|---|---|
| `api/{timetable,attendance,exams,assignments,materials,certificates}.ts` | Queries and mutations; existing timetable, exam and assignment hooks move here from `dashboard.ts` and `student.ts` |
| `api/batches.ts` | Adds `useTeachingBatches()`: active batches the user may work with |
| `api/client.ts` | Adds `apiBlob(path)` with the same refresh handling as `api` |
| `components/ExternalLink.tsx`, `lib/link.ts` | Safe links and their check |
| `components/LoadedList.tsx` | Table with loading, failed, empty and "no match" states for whole lists |
| `lib/useUnsaved.ts` | Asks before typed marks are lost |
| `pages/timetable/{TimetablePage,ClassFormDialog}.tsx` | Timetable |
| `pages/attendance/{AttendancePage,AttendanceSheet,MyAttendancePage}.tsx` | Attendance |
| `pages/exams/{ExamsPage,ExamFormDialog,ResultsPage,MyExamsPage}.tsx` | Exams and results |
| `pages/assignments/{AssignmentsPage,AssignmentFormDialog,SubmissionsPage,GradeDialog,MyAssignmentsPage,SubmitDialog}.tsx` | Assignments |
| `pages/materials/{MaterialsPage,MaterialFormDialog}.tsx` | Materials |
| `pages/certificates/{CertificatesPage,IssueCertificateDialog,VerifyPage}.tsx` | Certificates |

---

### Task 1: Search by full name (backend)

**Files (`backend/src/`):** Modify the `search` queries in `main/java/com/lumiora/lead/repository/LeadRepository.java`, `main/java/com/lumiora/repository/UserRepository.java`, `main/java/com/lumiora/student/repository/StudentRepository.java`. Test: new `test/java/com/lumiora/integration/NameSearchIntegrationTest.java`.

Each query also matches first and last name joined by one space; a missing last name counts as empty:

```sql
OR LOWER(CONCAT(l.firstName, ' ', COALESCE(l.lastName, ''))) LIKE LOWER(CONCAT('%', :search, '%'))
```

- [ ] **Step 1:** Write these tests and see the first three fail:
  - `leadsAreFoundByFullName`, `usersAreFoundByFullName`, `studentsAreFoundByFullName`: "Rahul Sharma" and "hul sha" find Rahul Sharma and not Rahul Verma
  - `aLeadWithoutALastNameIsStillFound`: "Meena" finds a lead whose last name is null
- [ ] **Step 2:** Change the queries.
- [ ] **Step 3:** Run `./mvnw test` in `backend/`; expect no failures. Commit `fix(backend): search people by full name`.

### Task 2: Batch dates in the timetable (backend, only if the user approves)

**The gap:** "Today's classes" on the admin and student dashboards lists batches that have not started or have already ended, because timetable replies carry no batch dates.

**Files:** Modify `backend/src/main/java/com/lumiora/timetable/dto/TimetableResponse.java`, `.../timetable/service/impl/TimetableServiceImpl.java`, `frontend/src/api/{types,dashboard}.ts`, `schema.d.ts` (`npm run api:types`). Tests: `AdmissionsAndFinanceIntegrationTest.java`, `api/dashboard.test.ts`.

**Interfaces (produces):** `TimetableEntry` gains `batchStartDate: string` and `batchEndDate: string`; `entriesToday(entries, now)` leaves out entries whose batch is not running on the local day of `now`, first and last day included.

- [ ] **Step 1:** Write these tests and see them fail: `timetableEntriesCarryTheBatchDates`; `leaves out a class of a batch that starts tomorrow`; `leaves out a class of a batch that ended yesterday`; `keeps a class on the batch's first and last day`.
- [ ] **Step 2:** Implement both sides.
- [ ] **Step 3:** Run all backend and frontend checks. Commit `fix: today's classes only list running batches`.

If it is not approved, the gap stays and is named in the final report.

### Task 3: Timetable

**Files:** Create `api/timetable.ts`, `components/LoadedList.tsx`, `pages/timetable/{TimetablePage,ClassFormDialog}.tsx` and tests. Modify `api/{types,contract,dashboard,student,batches}.ts`, `routes.tsx`.

**Interfaces (produces):**

```ts
useTimetable(): UseQueryResult<TimetableEntry[]>                       // GET /api/timetable, scoped by the backend
createClass(body), updateClass(id: number, body), removeClass(id: number)
useTeachingBatches(enabled?: boolean): { batches: Batch[]; options: SelectOption[]; hint?: string }   // active, UPCOMING or ONGOING, first 100
dayLabel: Record<DayOfWeek, string>                                    // 'Monday' …
LoadedList<T>(props: { query: UseQueryResult<unknown>; rows: T[]; columns: Column<T>[]; getRowKey; minWidth: number
  plural: string; filtered: boolean; onClearFilters: () => void })
```

Decisions:
- One section per day, Monday to Sunday, only days that have classes; today's section carries a "Today" badge. A row shows time, batch (course beneath), topic, room, and trainer for admins and students.
- Admin filters: batch, and Show = "Current" (default) or "Removed". Classes of completed or cancelled batches are left out everywhere.
- Form: batch, day, start and end time, room (100), topic (200), notes (500). End after start.
- Remove text: "Students and the trainer no longer see it. You can restore it under Removed."

- [ ] **Step 1:** Write these tests and see them fail:
  - `groups classes by day from Monday, earliest first, and marks today`
  - `a trainer and a student see their classes without actions`
  - `adds a class with the admin's organization and times as HH:mm`
  - `shows a clash on the form and keeps what was typed`
  - `emptying the room clears it, and the rest is sent along`
  - `removes a class, and restores it from Removed`
  - `leaves out classes of completed and cancelled batches`
- [ ] **Step 2:** Implement; route `timetable` for `ADMIN`, `TRAINER`, `STUDENT`.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): timetable`.

### Task 4: Attendance

**Files:** Create `api/attendance.ts`, `lib/useUnsaved.ts`, `pages/attendance/{AttendancePage,AttendanceSheet,MyAttendancePage}.tsx` and tests. Modify `api/{types,contract}.ts`, `pages/trainer/TrainerDashboardPage.tsx`, `routes.tsx`.

**Interfaces (produces):**

```ts
type SheetRow = { studentId: number; studentName: string; studentEmail: string; attendanceId: number | null
  status: AttendanceStatus | null; remarks: string | null }
useSheet(batchId: number | null, date: string)
saveSheet(body: Schemas['BulkAttendanceRequest'])
useMyAttendance(studentId: number, page: number); useMyAttendanceSummary(studentId: number)
attendanceLabel: Record<AttendanceStatus, string>                      // Present, Absent, Late, Half day
useUnsaved(dirty: boolean): { ask: (go: () => void) => void; dialog: ReactNode }
```

Decisions:
- Batch and date live in the URL (`?batchId=3&date=2026-12-26`); the date defaults to today, or the batch's last day if that has passed. The trainer dashboard's "Attendance to mark" rows link here.
- Each row: student, four choices as radio buttons, remark (500). Above: "Mark the rest present", which leaves existing choices alone, and a count such as "18 present · 1 absent · 1 not marked".
- Save sends rows with a status whose status or remark changed. It is disabled while there are none.
- Changing batch or date, or leaving the page, with unsaved marks asks: "Discard unsaved marks?" with "Keep editing" and "Discard".
- Student page: percentage with the four counts, then their record, newest first. No records shows "—", never 0%.
- Badges: Present success, Late warning, Half day warning, Absent danger.

- [ ] **Step 1:** Write these tests and see them fail:
  - `loads the sheet of the batch and day in the URL`
  - `marks the rest present without changing earlier choices`
  - `sends only changed rows, each with its remark`
  - `asks before a date change drops unsaved marks; Keep editing stays on the day`
  - `the day is limited to the batch's dates and today`, with the clock at 23:30 local time
  - `says when a batch has not started yet, and when nobody is enrolled`
  - `a refusal keeps the marks`
  - `a student sees their percentage and record, and a dash without records`
- [ ] **Step 2:** Implement; route `attendance` for the three roles.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): attendance`.

### Task 5: Exams

**Files:** Create `api/exams.ts`, `pages/exams/{ExamsPage,ExamFormDialog,MyExamsPage}.tsx` and tests. Modify `api/{types,contract,dashboard}.ts`, `lib/money.ts` (add `marksProblem`), `routes.tsx`.

**Interfaces (produces):**

```ts
type Exam (extended): description, maxMarks: number, batchId: number, courseName: string | null, trainerName: string | null
type ExamResult = { id: number; examId: number; examName: string; examDate: string; maxMarks: number; studentId: number
  studentName: string; studentEmail: string; marks: number; percentage: number; grade: string; remarks: string | null
  active: boolean; batchName: string | null }
useExams(); useExamResults(examId: number | null); useMyResults()
createExam(body), updateExam(id: number, body), setExamActive(id: number, active: boolean)
marksProblem(marks: string, max?: number): string | undefined          // up to 6 digits, 2 decimals, not above max
examStatusLabel: Record<ExamStatus, string>
```

Decisions:
- Columns: Exam (batch beneath), Date, Maximum marks, Status, Actions. "Results" links to `exams/:examId/results`; editing is for admins.
- Filters: search in name and batch, status. Upcoming first, soonest first, then past, latest first. Inactive exams show "Inactive", to admins only.
- Form: batch, name (200), date, maximum marks above 0, description (1000); edit adds Status, with the hint "This doesn't change by itself." Batch and maximum marks are locked once results exist.
- A past date is allowed, because results may be entered afterwards.
- Student page: "Upcoming exams" and "Results" with marks, percentage, grade and remark.

- [ ] **Step 1:** Write these tests and see them fail:
  - `lists upcoming exams first, then past ones`
  - `filters by text and status`
  - `schedules an exam with maximum marks as a number`
  - `locks batch and maximum marks once results exist`
  - `edit sends only what changed`
  - `a trainer sees results links but no add, edit or deactivate`
  - `a student sees upcoming exams and results with grade`
- [ ] **Step 2:** Implement; route `exams` for the three roles.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): exams`.

### Task 6: Exam results

**Files:** Create `pages/exams/ResultsPage.tsx` and its test. Modify `api/exams.ts`, `routes.tsx`.

**Interfaces:**
- Consumes: `useSheet` (as the student list, with today's date), `useExamResults`, `marksProblem`, `useUnsaved`.
- Produces: `createResult(examId: number, body)`, `updateResult(id: number, body)`, `removeResult(id: number)`.

Decisions:
- Rows are the enrolled students plus anyone who already has a result. Columns: Student, Marks ("of 100"), Percentage and grade (stored values, blank until saved), Remark (500).
- Save sends changed rows one after another: create, update, or remove when the marks were emptied. Each saved row is marked saved at once; a refused one shows its reason in the row, and the rest continue. A summary says "19 saved, 1 not saved".
- Emptying marks asks once before saving: "Remove 1 result? The student no longer sees it."
- Before the first save: "Each student is told their marks as soon as you save."
- A cancelled or inactive exam shows results read-only, with the reason.

- [ ] **Step 1:** Write these tests and see them fail:
  - `lists enrolled students and earlier results together, each once`
  - `creates, updates and leaves unchanged rows alone`
  - `one refused row keeps the others saved, and saving again sends only that row`
  - `refuses marks above the maximum before sending anything`
  - `marks for a removed result are sent as an update that makes it active`
  - `emptying marks asks, then removes the result`
  - `a cancelled exam is read-only`
- [ ] **Step 2:** Implement; route `exams/:examId/results` for `ADMIN` and `TRAINER`.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): exam results`.

### Task 7: Assignments

**Files:** Create `api/assignments.ts`, `lib/link.ts`, `components/ExternalLink.tsx`, all files of `pages/assignments/` and tests. Modify `api/{types,contract,student}.ts`, `routes.tsx`.

**Interfaces (produces):**

```ts
linkProblem(url: string): string | undefined          // 'Enter a link that starts with https:// or http://'
ExternalLink(props: { href: string; children: ReactNode })  // new tab, rel="noopener noreferrer"; plain text for any other scheme
useAssignments(); useSubmissions(assignmentId: number); useMySubmissions()
createAssignment, updateAssignment, removeAssignment, submitAssignment, resubmit, gradeSubmission
```

Decisions:
- Trainer list: Assignment (batch beneath), Due, Maximum marks, Status, Actions; filters batch and status. The title links to `assignments/:assignmentId`, the submissions page: Student, Submitted at (with "Late"), Status, Marks, and "Grade".
- Form: batch (fixed on edit), title (200), due date and time, maximum marks, link (1000), description (4000); edit adds Open or Closed. Lowering maximum marks below marks already given is refused in the form.
- Grade dialog: the answer text with its line breaks, the link, marks up to the maximum, feedback (2000). Grading again is allowed.
- Due times are sent as `YYYY-MM-DDTHH:mm:ss` in local time.
- Student page: "To do", "Submitted" and "Graded" groups. The submit dialog has an answer (5000) and a link; one of them is needed. After the due time it says "This will be marked late."
- Remove text: "Students no longer see it, and its submissions and marks are hidden. This can't be undone."

- [ ] **Step 1:** Write these tests and see them fail:
  - `linkProblem and ExternalLink refuse javascript:, data: and relative links`
  - `creates an assignment with a local due time`
  - `lists submissions, marks late ones, and grades one`
  - `refuses marks above the maximum`
  - `shows an answer as text, never as markup`
  - `a student submits an answer or a link, and needs one of them`
  - `a student can replace a submission until it is graded or closed`
  - `warns about a late submission after the due time`
  - `removing warns that it can't be undone`
- [ ] **Step 2:** Implement; routes `assignments` for `TRAINER` and `STUDENT`, `assignments/:assignmentId` for `TRAINER`.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): assignments`.

### Task 8: Materials

**Files:** Create `api/materials.ts`, `pages/materials/{MaterialsPage,MaterialFormDialog}.tsx` and tests. Modify `api/{types,contract}.ts`, `routes.tsx`.

**Interfaces:**
- Consumes: `linkProblem`, `ExternalLink`, `LoadedList`, `useTeachingBatches`.
- Produces: `useMaterials()`, `createMaterial`, `updateMaterial`, `removeMaterial(id: number)`; `materialTypeLabel: Record<MaterialType, string>`.

Decisions:
- Columns: Title as a link (description beneath), For (batch, or "Everyone in" the course), Type, Actions. Filters: search, type.
- Form: batch (fixed on edit), title (150), type, link (2048), description (2000). The hint says "Paste a link, for example from Google Drive or YouTube. Make sure your students can open it."

- [ ] **Step 1:** Write these tests and see them fail:
  - `lists materials with their batch or course and filters them`
  - `adds a material for one of the trainer's batches`
  - `refuses a link that is not http or https`
  - `course-wide materials have no actions for a trainer`
  - `a student sees links and no actions`
  - `removing warns that it can't be undone`
- [ ] **Step 2:** Implement; route `materials` for `TRAINER` and `STUDENT`.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): materials`.

### Task 9: Certificates

**Files:** Create `api/certificates.ts`, all files of `pages/certificates/` and tests. Modify `api/{client,enrollments,types,contract}.ts`, `routes.tsx`.

**Interfaces (produces):** `apiBlob(path: string): Promise<Blob>`; `saveBlob(blob: Blob, filename: string): void`; `useCertificates()`, `issueCertificate(body)`, `revokeCertificate(id: number)`, `downloadCertificate(certificate: Certificate)`, `useVerification(number: string)` (sent without a token).

Decisions:
- Columns: Student (email beneath; admins only), Course (batch beneath), Number, Issued on, Actions: Download, and Revoke for admins. Search in student, course and number.
- Issue dialog: a batch through `Lookup`, then a select with that batch's completed enrollments (first 100) that have no certificate; achievement (500) and remarks (1000). If there are none: "No one in this batch has completed it without a certificate. Mark enrollments as completed first."
- Revoke text: "The certificate stops being valid for anyone who checks it, and disappears from this list. This can't be undone, and no new certificate can be issued for this enrollment."
- `/verify/:number` works signed in or out: "Valid certificate", "This certificate was revoked", or "No certificate has this number", with student, course, institute and date for the first two.
- Files are named `<certificate number>.pdf`.

- [ ] **Step 1:** Write these tests and see them fail:
  - `issues a certificate for a completed enrollment without one`
  - `explains when nobody can get one`
  - `revoking says it is final`
  - `downloads the PDF under its number`
  - `a download with an expired token refreshes once and succeeds`
  - `a refused download shows the backend's reason`
  - `the public page tells valid, revoked and unknown numbers apart and sends no token`
  - `a student sees their own certificates with a download only`
- [ ] **Step 2:** Implement; route `certificates` for `ADMIN` and `STUDENT`, `/verify/:number` outside the sign-in guard.
- [ ] **Step 3:** Run all checks and commit `feat(frontend): certificates`.

### Task 10: Browser check

- [ ] **Step 1:** As `test.admin@`, `test.trainer@` and `test.student@lumiora.com` in Chrome at 390, 1280 and 1440 px: every page and dialog. Check for cut-off text, sideways scroll, console errors and failed requests. Mark a sheet by keyboard only.
- [ ] **Step 2:** If the user approved the test data, all in Lumiora Institute and only for "Test …" records: search "Test Student" by full name; add a class to "Test Batch B", try a clash, remove and restore it; mark today's attendance for "Test Batch B"; schedule "Test Exam B" and enter results; add "Test Assignment B", submit as Test Student, grade it; add and remove "Test Material"; mark Test Student's "Test Batch B" enrollment completed, issue a certificate, download it, open its verify page. The certificate is not revoked.
- [ ] **Step 3:** Fix findings, each with a failing test first, and commit `fix(frontend): academics browser findings`.
- [ ] **Step 4:** Review the whole branch against Review Focus, and hand over for the PR.

## Left out on purpose

- File uploads for assignments and materials: both store links only. The separate documents endpoint is not connected to them.
- Assignments, materials and course-wide materials for admins: allowed by the backend, but not in the admin menu.
- Attendance reports by batch and month: belong to Reports in 4e.
- Deleting a single attendance record: the sheet corrects it instead.
