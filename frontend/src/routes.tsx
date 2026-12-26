import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import type { Role } from './api/types'
import { useAuth } from './auth/authContext'
import { RedirectIfSignedIn, RequireAuth, RequireRole } from './auth/guards'
import { roleHome, ROLES } from './auth/roles'
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage'
import { Gallery } from './pages/Gallery'
import { NotFoundPage } from './pages/NotFoundPage'
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage'
import { LoginPage } from './pages/auth/LoginPage'
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage'
import { AccountantDashboardPage } from './pages/accountant/AccountantDashboardPage'
import { AssignmentsPage } from './pages/assignments/AssignmentsPage'
import { MyAssignmentsPage } from './pages/assignments/MyAssignmentsPage'
import { SubmissionsPage } from './pages/assignments/SubmissionsPage'
import { AuditLogPage } from './pages/auditLog/AuditLogPage'
import { AttendancePage } from './pages/attendance/AttendancePage'
import { MyAttendancePage } from './pages/attendance/MyAttendancePage'
import { BatchesPage } from './pages/courses/BatchesPage'
import { CertificatesPage } from './pages/certificates/CertificatesPage'
import { VerifyPage } from './pages/certificates/VerifyPage'
import { CoursesPage } from './pages/courses/CoursesPage'
import { CounselorDashboardPage } from './pages/counselor/CounselorDashboardPage'
import { StudentDashboardPage } from './pages/student/StudentDashboardPage'
import { SuperAdminDashboardPage } from './pages/superAdmin/SuperAdminDashboardPage'
import { TeamLeaderDashboardPage } from './pages/teamLeader/TeamLeaderDashboardPage'
import { TqmDashboardPage } from './pages/tqm/TqmDashboardPage'
import { TrainerDashboardPage } from './pages/trainer/TrainerDashboardPage'
import { OrganizationsPage } from './pages/organizations/OrganizationsPage'
import { ExamsPage } from './pages/exams/ExamsPage'
import { MyExamsPage } from './pages/exams/MyExamsPage'
import { NotificationsPage } from './pages/notifications/NotificationsPage'
import { ProfilePage } from './pages/profile/ProfilePage'
import { ReportsPage } from './pages/reports/ReportsPage'
import { ResultsPage } from './pages/exams/ResultsPage'
import { EnrollmentsPage } from './pages/enrollments/EnrollmentsPage'
import { MaterialsPage } from './pages/materials/MaterialsPage'
import { FeePage } from './pages/fees/FeePage'
import { FeesPage } from './pages/fees/FeesPage'
import { MyFeesPage } from './pages/fees/MyFeesPage'
import { PaymentsPage } from './pages/fees/PaymentsPage'
import { LeadsPage } from './pages/leads/LeadsPage'
import { CounselorPerformancePage } from './pages/performance/CounselorPerformancePage'
import { TrainerPerformancePage } from './pages/performance/TrainerPerformancePage'
import { TimetablePage } from './pages/timetable/TimetablePage'
import { UsersPage } from './pages/users/UsersPage'
import { AppShell } from './shell/AppShell'

const dashboards: Record<Role, ReactNode> = {
  SUPER_ADMIN: <SuperAdminDashboardPage />,
  ADMIN: <AdminDashboardPage />,
  TEAM_LEADER: <TeamLeaderDashboardPage />,
  TRAINER_QUALITY_MANAGER: <TqmDashboardPage />,
  TRAINER: <TrainerDashboardPage />,
  STUDENT: <StudentDashboardPage />,
  COUNSELOR: <CounselorDashboardPage />,
  ACCOUNTANT: <AccountantDashboardPage />,
}

/** Pages that are built, by path: menu entries from `nav.ts` and pages below them. Other menu entries show a placeholder. */
const modulePages: Partial<Record<Role, Record<string, ReactNode>>> = {
  SUPER_ADMIN: {
    'audit-log': <AuditLogPage />,
    reports: <ReportsPage />,
    organizations: <OrganizationsPage />,
    users: <UsersPage />,
  },
  ADMIN: {
    'audit-log': <AuditLogPage />,
    reports: <ReportsPage />,
    attendance: <AttendancePage />,
    certificates: <CertificatesPage />,
    courses: <CoursesPage />,
    'courses/batches': <BatchesPage />,
    enrollments: <EnrollmentsPage />,
    exams: <ExamsPage />,
    'exams/:examId/results': <ResultsPage />,
    fees: <FeesPage />,
    'fees/:feeId': <FeePage />,
    'fees/payments': <PaymentsPage />,
    leads: <LeadsPage />,
    performance: <CounselorPerformancePage />,
    'performance/trainers': <TrainerPerformancePage />,
    timetable: <TimetablePage />,
    users: <UsersPage />,
  },
  TEAM_LEADER: {
    courses: <CoursesPage />,
    'courses/batches': <BatchesPage />,
    leads: <LeadsPage />,
    performance: <CounselorPerformancePage />,
  },
  TRAINER_QUALITY_MANAGER: {
    courses: <CoursesPage />,
    'courses/batches': <BatchesPage />,
    performance: <TrainerPerformancePage />,
    timetable: <TimetablePage />,
  },
  TRAINER: {
    assignments: <AssignmentsPage />,
    'assignments/:assignmentId': <SubmissionsPage />,
    attendance: <AttendancePage />,
    exams: <ExamsPage />,
    'exams/:examId/results': <ResultsPage />,
    materials: <MaterialsPage />,
    timetable: <TimetablePage />,
  },
  STUDENT: {
    assignments: <MyAssignmentsPage />,
    attendance: <MyAttendancePage />,
    certificates: <CertificatesPage />,
    exams: <MyExamsPage />,
    fees: <MyFeesPage />,
    materials: <MaterialsPage />,
    timetable: <TimetablePage />,
  },
  COUNSELOR: {
    courses: <CoursesPage />,
    'courses/batches': <BatchesPage />,
    leads: <LeadsPage />,
  },
  ACCOUNTANT: {
    reports: <ReportsPage />,
    fees: <FeesPage />,
    'fees/:feeId': <FeePage />,
    'fees/payments': <PaymentsPage />,
  },
}

function HomeRedirect() {
  const { user } = useAuth()
  return <Navigate to={user ? roleHome(user.role) : '/login'} replace />
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<RedirectIfSignedIn />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>
      {/* Open even when signed in: the emailed link must always work. */}
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      {/* Printed on every certificate, for anyone who wants to check it. */}
      <Route path="/verify/:number" element={<VerifyPage />} />

      <Route element={<RequireAuth />}>
        <Route path="/" element={<HomeRedirect />} />
        {ROLES.map(role => (
          <Route key={role} element={<RequireRole roles={[role]} />}>
            <Route path={roleHome(role)} element={<AppShell />}>
              <Route index element={dashboards[role]} />
              {Object.entries(modulePages[role] ?? {}).map(([path, page]) => <Route key={path} path={path} element={page} />)}
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="*" element={<NotFoundPage inline />} />
            </Route>
          </Route>
        ))}
      </Route>

      {import.meta.env.DEV && <Route path="/dev/components" element={<Gallery />} />}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
