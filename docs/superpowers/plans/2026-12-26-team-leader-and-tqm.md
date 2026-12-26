# Team Leader and Trainer Quality Manager Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task in the current session. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add two roles below the institute admin. A team leader assigns leads to counselors and follows their results and active time. A trainer quality manager (TQM) assigns batches to trainers and follows their results.

**Architecture:** Both roles are ordinary Lumiora roles in one organization, created by an admin on the Users page. Assigning gets its own small endpoints, so a leader never needs the right to edit a whole batch. A new `performance` module reads existing data and sums it in SQL. A new `activity` module counts the minutes a counselor really uses the web app. The web app reuses the existing list, dialog, chart and period pieces.

**Tech Stack:** Java 21, Spring Boot, MySQL with Flyway, JUnit; React 19, TypeScript, TanStack Query, Vitest.

**Spec:** the user's request of 2026-12-26 and two answers: productive time is **active time in the app**, and leaders cover the **whole institute**. The remaining choices are listed under "Rules" for the user's review.

## Rules

| | Admin | Team leader | TQM | Counselor | Trainer |
|---|---|---|---|---|---|
| Role in code | `ADMIN` | `TEAM_LEADER` | `TRAINER_QUALITY_MANAGER` | `COUNSELOR` | `TRAINER` |
| Leads | Everything | See all, add, edit, assign | – | Own leads, as now | – |
| Convert or remove a lead | Yes | No | – | Own leads, as now | – |
| Courses and batches | Everything | View | View; assign a trainer | View, as now | – |
| Timetable | Everything | – | View all | – | Own, as now |
| Counselor performance | Yes | Yes | – | Own active time | – |
| Trainer performance | Yes | – | Yes | – | – |
| Users, fees, reports, audit log | As now | – | – | – | – |

- The admin stays above both roles and can do everything they can. Only an admin creates, edits or deactivates them.
- Neither role can see or change anything not listed here. An endpoint that has no rule for them refuses them.
- Every assignment is written to the audit log with who did it, and the counselor or trainer is notified.

### What performance shows

Period: this month by default; the same choices as Reports.

| Counselors | Trainers |
|---|---|
| Now: open leads, overdue follow-ups | Now: active batches, students, submissions waiting for a grade |
| In the period: leads received, converted, lost, conversion rate | In the period: classes with attendance recorded, students' attendance %, average exam result % |
| In the period: active time, and per day as a chart | – |

- Work counts for whoever did it: attendance for the person who marked it, not for the batch's present trainer. Student attendance and exam averages belong to the batch's present trainer, and the page says so.
- "—" is shown when there is nothing to measure, never 0%.

### How active time works

- While a counselor is signed in, the web app reports once a minute, but only if they clicked, typed, scrolled or touched during that minute and the tab was visible.
- The server adds at most one minute per real minute per person, so two tabs or two devices never count double.
- Stored per day: minutes, first and last activity. No pages, clicks or texts are stored.
- It starts counting when this feature goes live; there is no history before that.
- Calls and meetings away from the app are not counted. The page says this, so the number is not mistaken for working hours.
- Counselors see their own active time on their dashboard.

## Global Constraints

- Work on `feature/team-leads`, cut from `main`. One commit per task, pushed. The user opens and merges the PR after the step is reported finished.
- Schema changes only in the new `V3__team_leads.sql`; applied migrations are never edited.
- No new packages.
- Thin controllers, rules in transactional services, organization checks through `CurrentUserService`. Another organization's records answer 404.
- Web: design tokens only, unfilled badges, sentence case, local dates through `localIsoDate`.
- Tests first: watch each new test fail, then pass. Before each commit: all backend tests, or all frontend tests, lint and build, whichever side changed.
- `docs/api/lumiora-role-accounts.postman_collection.json` stays out of commits.

## Review Focus

1. Existing code treats "not a trainer" or "not a counselor" as an admin, for example when editing a trainer's profile. The new roles must not gain rights that way. (Task 1)
2. A leader assigns to someone inactive, of another role, or in another institute: refused, and nothing is changed. (Tasks 2, 3)
3. Fifty leads are assigned and one of them was just converted: none are assigned, and the message names the problem. (Task 2)
4. A batch goes to a trainer who already teaches at that time: refused with the clashing class. (Task 3)
5. Two tabs, a sleeping laptop, or midnight: active time never exceeds real time and lands on the right day. (Task 4)

## File Structure

| File | Responsibility |
|---|---|
| `db/migration/V3__team_leads.sql` | `leads.assigned_at`, `leads.lost_at`, table `activity_days` |
| `RoleConstants`, `SecurityConfig`, role checks in services | The two roles and what they may reach |
| `lead/`: `LeadAssignRequest`, `LeadService.assign` | Assign one or many leads |
| `batch/`: `BatchTrainerRequest`, `BatchService.assignTrainer` | Assign or clear a trainer |
| `activity/` (entity, repository, service, controller) | Active minutes per person and day |
| `performance/` (dto, queries, service, controller) | Counselor and trainer performance |
| `frontend/src/auth/roles.ts`, `shell/nav.ts`, `routes.tsx` | Roles, menus, routes |
| `frontend/src/api/{activity,performance}.ts`, `lib/useActivityPing.ts` | Requests, minute counter |
| `frontend/src/pages/leads/AssignLeadsDialog.tsx`, `pages/courses/AssignTrainerDialog.tsx` | Assigning |
| `frontend/src/pages/performance/{CounselorPerformancePage,TrainerPerformancePage,ActiveTimeDialog}.tsx` | Performance |
| `frontend/src/pages/{teamLeader,tqm}/*DashboardPage.tsx` | The two dashboards |

---

## Backend

### Task 1: The two roles and their limits

**Produces:** `RoleConstants.TEAM_LEADER`, `RoleConstants.TRAINER_QUALITY_MANAGER`. The existing start-up step creates both in the database.

- [ ] **Step 1:** Write `TeamRolesAccessIntegrationTest` and see it fail:
  - `anAdminCanCreateBothRoles`; `aLeaderCannotCreateUsers`;
  - `aTeamLeaderSeesEveryLeadOfTheInstituteAndNoOther`; `aTeamLeaderCanAddAndEditButNotRemoveOrConvert`;
  - `aTqmSeesEveryBatchAndClassButCannotEditThem`;
  - `leadersCanListTheirPeopleButNotChangeThem`: `GET /api/counselors` and `GET /api/trainers` work for the right role, `PUT` answers 403;
  - `everythingElseIsRefused`: one list of method and path for each role, covering users, fees, payments, reports, audit log, attendance, exams, results, assignments, materials, certificates, documents, enrollments and students, all 403.
- [ ] **Step 2:** Implement: URL rules in `SecurityConfig`, with the `authenticated()` academic rules changed to name their roles. Read every `hasRole`/`isTrainer()`/`isCounselor()` branch and replace "not X means admin" with an explicit admin check.
- [ ] **Step 3:** `GET /api/dashboard/me` answers for both roles; announcements can be sent to both.
- [ ] **Step 4:** All backend tests pass. Commit `feat(backend): team leader and trainer quality manager roles`.

### Task 2: Assign leads

**Produces:** `PUT /api/leads/assignment` with `{ leadIds: 1 to 100, counselorId: number or null }`, for admins and team leaders. Replies with the number of leads changed.

- [ ] **Step 1:** Migration: `assigned_at` (filled with `created_at` where a counselor is set) and `lost_at` (left empty, since the real date is unknown).
- [ ] **Step 2:** Write `LeadAssignmentIntegrationTest` and see it fail: `assignsManyAtOnce`; `movesALeadFromOneCounselorToAnother`; `nullTakesTheCounselorAway`; `refusesConvertedLostRemovedOrForeignLeadsAndChangesNone`; `refusesSomeoneWhoIsNotAnActiveCounselorHere`; `aCounselorCannotAssign`; `theCounselorGetsOneNotificationForManyLeads`; `writesTheAuditLog`; `assignedAtAndLostAtFollowEveryWayToChangeALead`; `unassignedLeadsCanBeListed` (`GET /api/leads?unassigned=true`).
- [ ] **Step 3:** Implement. The existing edit and add paths use the same method to set a counselor, so the date is always right.
- [ ] **Step 4:** All backend tests pass. Commit `feat(backend): assign leads to counselors`.

### Task 3: Assign batches

**Produces:** `PUT /api/batches/{id}/trainer` with `{ trainerId: number or null }`, for admins and TQMs.

- [ ] **Step 1:** Write `BatchTrainerIntegrationTest` and see it fail: `assignsAndReplacesATrainer`; `nullTakesTheTrainerAway`; `refusesACompletedCancelledOrInactiveBatch`; `refusesSomeoneWhoIsNotAnActiveTrainerHere`; `refusesATrainerWhoTeachesAtThatTime`, also through the existing edit form; `batchesWhoseDatesDoNotOverlapDoNotClash`; `notifiesTheNewTrainerAndWritesTheAuditLog`; `unassignedBatchesCanBeListed` (`GET /api/batches?unassigned=true`).
- [ ] **Step 2:** Implement; the timetable's own clash rule is reused, not copied.
- [ ] **Step 3:** All backend tests pass. Commit `feat(backend): assign batches to trainers`.

### Task 4: Active time

**Produces:** `POST /api/activity/ping` (counselors only, no body). Table `activity_days`: `user_id`, `activity_date`, `active_minutes`, `first_at`, `last_at`, unique per person and day.

- [ ] **Step 1:** Write `ActivityIntegrationTest` with a fixed clock and see it fail: `eachMinuteCountsOnce`; `aSecondTabInTheSameMinuteAddsNothing`; `aGapIsNotCounted`; `afterMidnightANewDayStarts`; `twoFirstPingsAtOnceMakeOneRow`; `otherRolesAreRefused`.
- [ ] **Step 2:** Implement with one atomic insert-or-update; 55 seconds is the smallest gap that counts as a new minute.
- [ ] **Step 3:** All backend tests pass. Commit `feat(backend): counselor active time`.

### Task 5: Performance

**Produces:** `GET /api/performance/counselors?from&to`, `GET /api/performance/counselors/{id}/activity?from&to` (minutes per day; counselors may ask for themselves), `GET /api/performance/trainers?from&to`. At most 366 days.

- [ ] **Step 1:** Write `PerformanceIntegrationTest` and see it fail, with exact figures for two counselors and two trainers, plus: `someoneWithoutWorkStillAppears`; `theWholeLastDayCounts`; `ratesAreEmptyWhenThereIsNothingToMeasure`; `attendanceCountsForWhoMarkedIt`; `otherInstitutesNeverAppear`; `eachRoleSeesOnlyItsOwnPage`; `inactivePeopleWithWorkInThePeriodAreIncluded`.
- [ ] **Step 2:** Implement with grouped queries: a fixed number per page, however many people there are.
- [ ] **Step 3:** All backend tests pass. Commit `feat(backend): counselor and trainer performance`.

---

## Web app

### Task 6: Roles, menus and access

**Consumes:** regenerated API types (`npm run api:types`).

- [ ] **Step 1:** Write tests and see them fail: both roles land on their own home (`/team-leader`, `/tqm`), see exactly their menu, and get "no access" elsewhere; the Users form and filter offer "Team leader" and "Trainer quality manager".
- [ ] **Step 2:** Implement. Menus:
  - Team leader: Leads, Courses & batches, Performance.
  - TQM: Courses & batches, Timetable, Performance.
  - Admin, under Organization: Performance, with the tabs Counselors and Trainers.
- [ ] **Step 3:** Leader pages take their people from `/api/counselors` and `/api/trainers`, because only admins may read `/api/users`.
- [ ] **Step 4:** All checks pass. Commit `feat(frontend): team leader and TQM roles`.

### Task 7: Assign leads and batches

- [ ] **Step 1:** Write tests and see them fail:
  - Leads: tick one, several or all on the page, then "Assign"; the dialog lists counselors with their number of open leads; converted and lost leads can't be ticked; ticks are cleared when the filter or page changes; a refusal shows the backend's reason and keeps the ticks; a filter "Not assigned"; a team leader sees no convert or remove buttons.
  - Batches: "Assign trainer" on each open batch, a filter "No trainer", and the clash message.
- [ ] **Step 2:** Implement for admins and leaders alike.
- [ ] **Step 3:** All checks pass. Commit `feat(frontend): assign leads and batches`.

### Task 8: Active time and performance pages

- [ ] **Step 1:** Write tests and see them fail: the counter sends only after real activity, not when idle, hidden or signed out, and only for counselors; a failed report is dropped silently; both tables show their columns, sorting and "—"; the period is kept in the address; a counselor's name opens their active time per day; the note about calls outside the app is shown; the counselor's dashboard shows their own active time.
- [ ] **Step 2:** Implement. Time is written as "3 h 20 min".
- [ ] **Step 3:** All checks pass. Commit `feat(frontend): performance and active time`.

### Task 9: The two dashboards

| | Top figures | Cards |
|---|---|---|
| Team leader | Leads not assigned, open leads, overdue follow-ups, conversion rate this month | Counselors this month, lead pipeline |
| TQM | Batches without a trainer, active batches, classes recorded this month, submissions to grade | Trainers this month, today's classes |

- [ ] **Step 1:** Write tests and see them fail: figures, links, and a failed card that can be retried.
- [ ] **Step 2:** Implement. All checks pass. Commit `feat(frontend): team leader and TQM dashboards`.

### Task 10: Check in Chrome and documents

- [ ] **Step 1:** If the user approved the test data, in Lumiora Institute only: create "Test Team Leader" and "Test TQM"; assign "Test Lead One" to Test Counselor through the new page; take the trainer off "Test Batch B" and assign Test Trainer again; try a clash.
- [ ] **Step 2:** Check as admin, team leader, TQM, counselor and trainer at 390, 1280 and 1440 px, and leave the counselor idle for some minutes to see the time stop.
- [ ] **Step 3:** Fix findings, each with a failing test first.
- [ ] **Step 4:** Update the README's roles, pages and API tables, the changelog and `docs/architechture/modules.md`.
- [ ] **Step 5:** Review the whole branch against Review Focus, and hand over for the PR.

## Left out on purpose

- Separate teams inside one institute: the user chose the whole institute. A team can be added later without changing these pages.
- Active time for trainers: the user asked for it for counselors only, and trainers mostly work in class.
- Targets, rankings and scores: the page shows facts and leaves the judgement to people.
- Logging calls: the user chose automatic time only.
