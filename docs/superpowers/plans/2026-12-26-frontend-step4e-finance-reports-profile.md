# Frontend Step 4e: Fees, Reports, Audit Log, Notifications and Profile Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task in the current session. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the last modules: fees and payments, reports, audit log, notifications, and a page for one's own profile and password. After this step no menu entry leads to a placeholder.

**Architecture:** Two small backend changes come first: searching fees and payments, and charging a cancelled fee again. The pages reuse the 4b to 4d pieces (`PagedList`, `LoadedList`, `Lookup`, `useForm`, `useListParams`, `ConfirmDialog`, `apiBlob`, `saveBlob`). Reports and lists keep their filters in the URL. The auth context learns to take over a new session or changed details, for the profile page.

**Tech Stack:** React 19, TypeScript 7, Tailwind v4 tokens, React Router 8, TanStack Query 5, Vitest + Testing Library. Backend tasks: Java, Spring Boot, JUnit, MySQL.

**Spec:** `docs/superpowers/specs/2026-12-14-frontend-foundation-design.md`

## Global Constraints

- Work on `feature/frontend-finance-reports`, cut from `feature/frontend-academics`. The 4d PR is merged first. One commit per task, pushed. The user opens and merges the PR after the whole step is reported finished.
- No new entries in `package.json`. Backend changes are only Task 1 and, if approved, Task 2.
- Design tokens only, never raw hex. Unfilled badges. Sentence case. JetBrains Mono for receipt numbers. Local dates through `localIsoDate`, never `toISOString()`.
- One person's money is always exact: `formatMoney`. Only totals on tiles and charts are rounded (`formatInr`).
- Tests first: watch each new test fail, then pass. Before each commit: all tests, lint and build pass.
- `docs/api/lumiora-role-accounts.postman_collection.json` stays out of commits.

## Who sees what

| Page | Super Admin | Admin | Accountant | Student | Trainer, Counselor |
|---|---|---|---|---|---|
| `fees`, `fees/payments`, `fees/:feeId` | – | Manage | Manage | `fees` only: own fees, payments, receipts | – |
| `reports` | All reports, all or one organization | All reports | Finance only | – | – |
| `audit-log` | All organizations | Own organization | – | – | – |
| `notifications` | Read, send | Read, send | Read | Read | Read |
| `profile` (account menu) | Own | Own | Own | Own | Own |

## Backend rules the pages must follow

| Rule | Effect on the page |
|---|---|
| Accountants get 403 for `/api/students`, and fee and payment lists have no text search | Task 1 adds `search` to both |
| Students get 403 for `/api/fees` and `/api/payments`; their own come from `/api/students/{own id}/fees` and `/payments` | Student page uses these with `user.id` |
| One fee per enrollment. A second create is refused even if the first is cancelled | Task 2 lifts this for cancelled fees |
| The payable amount cannot go below what is paid; a discount cannot exceed the total | Checked in the form, and the backend's refusal shows on it |
| A due date can be changed but not removed | Emptying it is refused in the form |
| A fee with recorded payments cannot be cancelled | Cancel appears only at ₹0 paid |
| A payment needs an amount up to the balance, a date not in the future, and a method | Same checks in the form |
| A payment's amount and date can never be changed. Method, reference and notes can; `''` clears the last two | Dialog says: cancel it and record it again to change the amount |
| Payments taken by Razorpay cannot be cancelled here | No cancel for rows with a `gatewayPaymentId`, and a line that says why |
| Older cancelled payments have no date or reason | Shown only when present |
| Recording a payment notifies the student, and emails the receipt if email is on | The dialog says so |
| `GET /api/reports/finance`: fee totals are as of today, only collections follow the period | Two cards, "Collected in this period" and "Fees as of today" |
| Percentages come back as 0 when there is nothing to count | "—" when no sessions, or no converted or lost leads |
| Accountants may only export payments | Only that button |
| Exports stop at 50,000 rows and are written to the audit log | Nothing extra |
| Audit log: exact filters only (person id, action, record type, date-times); admins are limited to their organization | "Person" is a `Lookup` over `/api/users` |
| Notifications come as one whole list. Only one's own can be marked read, and it cannot be undone | Filter and "Show more" in the browser |
| An announcement goes to every active user of the organization, or of one role, the sender included. It cannot be taken back and sends no email | A second step names the audience before sending |
| A phone number can be changed but not removed; email, role and organization cannot be changed by oneself | Read-only, with "Ask an admin to change these" |
| Changing the password ends every session and returns a new one | The new tokens replace the old at once; other devices are signed out |

## Review Focus

1. The connection drops while a payment is being saved: it may or may not be recorded. The user must be told to check first, not to try again. (Task 4)
2. Paise: ₹1,000.50 must never be shown as ₹1,001 on a fee, payment or balance. (Task 3)
3. Two people take a payment for the same fee: the second one's refusal shows the backend's reason, and the balance on screen refreshes. (Task 4)
4. After a password change the user stays signed in, also after a reload and after the access token expires. (Task 9)
5. A report period such as "Last month" in January, and a "to" date in the audit log: the whole last day counts, in local time. (Tasks 6, 7)

## File Structure

| File (`frontend/src/`) | Responsibility |
|---|---|
| `api/{fees,payments,reports,auditLog,notifications,profile}.ts` | Queries and mutations; `useOverdueFees` and `useRecentPayments` stay where they are |
| `lib/money.ts`, `lib/format.ts` | `paymentProblem`; `formatMoney` |
| `lib/periods.ts` | Named report periods to dates |
| `auth/{authContext,AuthProvider}` | `updateUser`, `replaceSession` |
| `components/FileButton.tsx` | Button that downloads a file and shows why if it fails; `CertificatesPage` keeps its own table version |
| `pages/fees/{FeesPage,PaymentsPage,FeePage,FeeFormDialog,PaymentDialog,EditPaymentDialog,MyFeesPage,feeBadge}` | Fees and payments |
| `pages/reports/ReportsPage.tsx`, `pages/auditLog/AuditLogPage.tsx` | Reports, audit log |
| `pages/notifications/{NotificationsPage,AnnouncementDialog}.tsx` | Notifications |
| `pages/profile/ProfilePage.tsx` | Own details and password |

---

### Task 1: Search fees and payments (backend)

**The gap:** staff cannot look up a student's fee or a receipt by name or number, and accountants may not read the student list.

**Files:** Modify `backend/.../fee/repository/{FeeAccountRepository,PaymentRepository}.java`, `fee/service/*`, `fee/controller/{FeeController,PaymentController}.java`, and the CSV export's call in `ReportServiceImpl`. Test: `NameSearchIntegrationTest.java`.

**Interfaces (produces):** `GET /api/fees?search=` matches the student's first, last or full name and email. `GET /api/payments?search=` matches the same and the receipt number. Any case, part of a word, blank means no filter. Same pattern as `LeadRepository.search`.

- [ ] **Step 1:** Write these tests and see them fail: `feesAreFoundByFullNameAndEmail`; `paymentsAreFoundByFullNameAndReceiptNumber`; `anAccountantOnlyFindsFeesOfTheirOrganization`; `blankSearchReturnsEverything`.
- [ ] **Step 2:** Implement. Existing callers pass `null`.
- [ ] **Step 3:** Run all backend tests, then `npm run api:types`. Commit `feat(backend): search fees and payments`.

### Task 2: Charge a cancelled fee again (backend, only if the user approves)

**The gap:** a fee cancelled by mistake can never be set again while the student stays enrolled, so the student is not charged. `createForEnrollment` can already reopen a cancelled fee, but `create` refuses before it gets there.

**Files:** Modify `FeeServiceImpl.create`. Test: `AdmissionsAndFinanceIntegrationTest.java`.

- [ ] **Step 1:** Write these tests and see the first fail: `aCancelledFeeCanBeChargedAgain` (POST `/api/fees` with the same enrollment gives 201, the same fee id, the new amounts and status PENDING); `aSecondFeeForAnEnrollmentIsStillRefused` (409).
- [ ] **Step 2:** Refuse only if the existing fee is not `CANCELLED`.
- [ ] **Step 3:** Run all backend tests. Commit `fix(backend): allow charging a cancelled fee again`.

If it is not approved, the cancel dialog says that the student can't be charged for this enrollment again, and "Charge again" is left out of Task 3.

### Task 3: Fees

**Files:** Create `api/fees.ts`, `pages/fees/{FeesPage,FeePage,FeeFormDialog,feeBadge}` and tests. Modify `api/{types,contract}.ts`, `lib/{money,format}.ts`, `routes.tsx`, and the single-amount cells of `RecentPaymentsCard`, `OverdueFeesCard`, `CoursesPage`, `BatchTermsFields`.

**Interfaces (produces):**

```ts
formatMoney(amount: number): string          // '₹35,000', and '₹1,000.50' when there are paise
useFees(filters: { search; status; batchId; overdue; page }), useFee(id: number)
createFee(body), updateFee(id, body), cancelFee(id)
feeStatusLabel: Record<FeeStatus, string>    // Not paid, Partly paid, Paid, Cancelled
```

Decisions:
- `fees` and `fees/payments` are two tabs, like Courses and Batches. Fees list: student (email beneath), batch (course beneath), to pay, paid, balance, due, status; the student's name opens `fees/:feeId`. An overdue fee has an "Overdue" badge instead of its status.
- Filters: search, batch (`Lookup`), status, and "Overdue only", all in the URL. Oldest due date first.
- Fee page: total, discount, to pay, paid, balance, due date; the fee's payments (Task 4); actions "Record payment", "Edit fee", "Cancel fee", or "Charge again" on a cancelled fee.
- "Add fee": batch `Lookup`, then the batch's enrolled or completed students without a fee; total, discount, due date. If there are none: "Everyone in this batch has a fee."
- "Charge again" is the same form for the fee's enrollment, prefilled with the old amounts and an empty due date.

- [ ] **Step 1:** Write these tests and see them fail:
  - `formatMoney keeps paise and leaves out empty ones`
  - `lists fees and finds them by student, batch, status and overdue`
  - `a name opens the fee with its amounts`
  - `adds a fee only for students without one`
  - `edit sends only what changed and refuses less than what is paid`
  - `emptying the due date is refused`
  - `cancel is offered only when nothing is paid`
  - `a cancelled fee can be charged again`
  - `an unknown fee shows the not-found page`
- [ ] **Step 2:** Implement; routes `fees` and `fees/:feeId` for `ADMIN` and `ACCOUNTANT`.
- [ ] **Step 3:** Run all checks. Commit `feat(frontend): fees`.

### Task 4: Payments and receipts

**Files:** Create `api/payments.ts`, `components/FileButton.tsx`, `pages/fees/{PaymentsPage,PaymentDialog,EditPaymentDialog}` and tests. Modify `FeePage`, `routes.tsx`.

**Interfaces (produces):**

```ts
usePayments(filters: { search; method; status; from; to; page }), useFeePayments(feeId: number)
recordPayment(feeId, body), updatePayment(id, body), cancelPayment(id, reason?: string)
downloadReceipt(payment: Payment): Promise<void>      // saved as '<receiptNumber>.pdf'
paymentMethodLabel: Record<PaymentMethod, string>     // moved out of RecentPaymentsCard
paymentProblem(amount: string, balance: number): string | undefined   // 'The balance is ₹35,000'
FileButton(props: { label: string; load: () => Promise<void>; children })
```

Decisions:
- Record payment: amount (empty, with "Balance ₹35,000" as hint and a "Pay in full" button that fills it), date (today, `max` today), method (all but Online, which is only for the gateway), reference (100), installment number (optional, whole number from 1), notes (500). Before sending, the button reads "Record ₹5,000".
- If the server cannot be reached or answers 5xx while recording: "This payment may have been saved. Check the list below before you record it again." The dialog stays open, the fee and its payments load again, and nothing is sent twice by itself.
- If it is refused because the balance has changed, the backend's reason shows and the fee loads again.
- Cancel payment asks for a reason (500, required here although the backend does not insist) and says that the amount goes back to the balance.
- Payments list: receipt, date, student, amount, method, status, receipt download. A cancelled payment shows its date and reason if known.

- [ ] **Step 1:** Write these tests and see them fail:
  - `records a payment and shows the new balance`
  - `refuses more than the balance, zero and a future date`
  - `accepts paise and sends them exactly`
  - `a lost connection warns that the payment may be saved and loads the list again`
  - `a refusal because the balance changed shows the reason and the new balance`
  - `a double click records one payment`
  - `edits method, reference and notes only`
  - `cancelling needs a reason and says where the money goes`
  - `an online payment cannot be cancelled here`
  - `finds payments by student, receipt number, method, status and dates`
  - `downloads a receipt under its number and shows why it failed`
- [ ] **Step 2:** Implement; route `fees/payments` for `ADMIN` and `ACCOUNTANT`.
- [ ] **Step 3:** Run all checks. Commit `feat(frontend): payments and receipts`.

### Task 5: A student's fees

**Files:** Create `pages/fees/MyFeesPage.tsx` and test. Modify `api/{fees,payments}.ts` (`useStudentFees(id)`, `useStudentPayments(id)`), `routes.tsx`.

Decisions: a "To pay" figure (sum of the balances of active fees) with the next due date; one item per fee with batch, to pay, paid, balance, due date and badge; then payments with receipt download. No pay button. Cancelled fees are listed last and never counted.

- [ ] **Step 1:** Write these tests and see them fail: `shows what is left to pay and by when`; `a cancelled fee is not counted`; `marks an overdue fee`; `lists payments with receipts`; `a failed load is not shown as nothing to pay`.
- [ ] **Step 2:** Implement; route `fees` for `STUDENT`.
- [ ] **Step 3:** Run all checks. Commit `feat(frontend): a student's fees`.

### Task 6: Reports

**Files:** Create `api/reports.ts`, `lib/periods.ts`, `pages/reports/ReportsPage.tsx` and tests. Modify `routes.tsx`, `app.flow.test.tsx`, `shell/AppShell.test.tsx` (both use Reports as the placeholder page; they need its API replies now).

**Interfaces (produces):** `periodRange(period: 'this-month' | 'last-month' | 'this-year' | 'all' | 'custom', today: Date, custom?: { from: string; to: string }): { from?: string; to?: string }`.

Decisions:
- Period: "This month" (default), "Last month", "This year" (January to today), "All time", "Custom" with two dates. In the URL. Super admins also choose "All organizations" (default) or one.
- Cards: Collected in this period (total, number of payments, by method, cancelled amount), Fees as of today (to pay, paid, balance, overdue), Enrollments by status, Attendance (percentage, counts), Leads by status with conversion. Accountants see the first two. Counts are labelled bars like the lead pipeline, not new chart types.
- Each card loads and fails on its own. "Export CSV" on Collected, Enrollments, Attendance and Leads, for the chosen period and organization.

- [ ] **Step 1:** Write these tests and see them fail:
  - `last month in January is December of the year before`
  - `loads every report for the chosen period`
  - `says which figures are as of today`
  - `shows a dash when there is nothing to count`
  - `a custom period with the end before the start is refused and nothing is loaded`
  - `an accountant sees finance only and can export payments only`
  - `a super admin can choose one organization`
  - `exports the chosen period as CSV`
  - `one failed report does not hide the others`
- [ ] **Step 2:** Implement; route `reports` for `SUPER_ADMIN`, `ADMIN`, `ACCOUNTANT`.
- [ ] **Step 3:** Run all checks. Commit `feat(frontend): reports`.

### Task 7: Audit log

**Files:** Create `api/auditLog.ts`, `pages/auditLog/AuditLogPage.tsx` and test. Modify `api/{types,contract,people}.ts` (`findUsers`), `routes.tsx`.

Decisions:
- Columns: when (date and time), who (email, or "System"), what (such as "Signed in", "Changed", "Exported"), record ("Payment 12"), details in full. Super admins also see the organization's name.
- Filters: person, action, record type, from, to. A day is sent as `T00:00:00` to `T23:59:59.999999`.
- Known record types get readable names; an unknown one is shown as it is. Read only.

- [ ] **Step 1:** Write these tests and see them fail: `lists entries in plain words, latest first`; `filters by person, action, record type and days`; `the last day counts to its end`; `shows an unknown record type as it is`; `a super admin sees the organization`; `an entry without a person says System`.
- [ ] **Step 2:** Implement; route `audit-log` for `ADMIN` and `SUPER_ADMIN`.
- [ ] **Step 3:** Run all checks. Commit `feat(frontend): audit log`.

### Task 8: Notifications

**Files:** Create `api/notifications.ts`, `pages/notifications/{NotificationsPage,AnnouncementDialog}.tsx` and tests. Modify `api/{types,contract}.ts`, `routes.tsx`. Delete `pages/ModulePlaceholder.tsx`, which nothing uses any more.

**Interfaces (produces):** `useNotifications()`, `markRead(id)`, `markAllRead()`, `sendAnnouncement(body)`.

Decisions:
- Newest first; unread ones have a dot and medium weight, and say "Unread" to screen readers. Tabs "All" and "Unread". 30 at a time with "Show more".
- "Mark as read" per item, "Mark all as read" above. Both also update the bell.
- Admins and super admins: "Send announcement" with audience (Everyone or one role), title (200), message (2000); super admins choose the organization first. Then a confirm step: "Send to all students of Lumiora Institute? It can't be taken back." Afterwards "Sent to 12 people". Type is always `ANNOUNCEMENT`.

- [ ] **Step 1:** Write these tests and see them fail: `lists notifications newest first and marks the unread ones`; `marking one or all as read updates the bell`; `filters unread and shows more`; `an admin sends an announcement to one role after confirming`; `going back from the confirm step keeps the text`; `a super admin has to choose an organization`; `others cannot send`; `shows why an announcement was refused`.
- [ ] **Step 2:** Implement; route `notifications` for every role.
- [ ] **Step 3:** Run all checks. Commit `feat(frontend): notifications`.

### Task 9: Own profile and password

**Files:** Create `api/profile.ts`, `pages/profile/ProfilePage.tsx` and tests. Modify `auth/{authContext.ts,AuthProvider.tsx}`, `shell/TopBar.tsx` ("Your profile" above "Sign out"), `routes.tsx`, `test/renderApp`.

**Interfaces (produces):** `AuthContextValue` gains `updateUser(user: CurrentUser): void` and `replaceSession(res: AuthResponse): void` (stores both tokens, then the user).

Decisions:
- Card "Your details": first name, last name, phone; email, role and organization as text with "Ask an admin to change these" ("another super admin" for super admins). The name in the top bar changes at once.
- Card "Password": current, new, repeat. A wrong current password shows on that field. Afterwards: "Password changed. Other devices have been signed out."
- Passwords are cleared from the form after success and are never logged.

- [ ] **Step 1:** Write these tests and see them fail: `saves only what changed and updates the name in the top bar`; `a phone number can be changed but not removed`; `email, role and organization are read-only`; `a wrong current password shows on its field`; `the new password must follow the rule and match its repeat`; `after a change the new tokens are used, also after a reload`; `the account menu opens the profile`.
- [ ] **Step 2:** Implement; route `profile` for every role.
- [ ] **Step 3:** Run all checks. Commit `feat(frontend): own profile and password`.

### Task 10: Browser check

- [ ] **Step 1:** As `test.admin@`, `test.accountant@`, `test.student@` and `test.trainer@lumiora.com` in Chrome at 390, 1280 and 1440 px: every page and dialog. Check for cut-off text, sideways scroll, console errors and failed requests.
- [ ] **Step 2:** If the user approved the test data, all in Lumiora Institute. Buttons are matched by their exact names, and rows by student and batch:
  - Record ₹5,000 on Test Student's ₹35,000 fee, correct its reference, download the receipt, then cancel it. Record ₹2,000.50, which stays.
  - Cancel Test Lead Three's ₹9,000 fee and charge it again.
  - Export each CSV once.
  - Send one announcement titled "Test announcement" to accountants.
  - As Test Accountant: change the phone number and the password, reload, then change both back.
- [ ] **Step 3:** The super admin's Reports, Audit log and Notifications pages: only if the user approved using that login, and only to view.
- [ ] **Step 4:** Fix findings, each with a failing test first, and commit `fix(frontend): finance and reports browser findings`.
- [ ] **Step 5:** Review the whole branch against Review Focus, and hand over for the PR.

## Left out on purpose

- Paying online: the backend supports Razorpay, but it is switched off and needs the institute's own account and keys. Fits with deployment.
- Notifications to a single person, and removing one: allowed by the backend, but no step asks for them.
- Fees and payments for super admins: not in their menu. They see totals in Reports.
- Changing one's own email: needs an admin, by the backend's rule.
- Attendance reports by batch: the report endpoint has no batch filter.
