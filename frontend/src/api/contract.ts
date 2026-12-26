import type * as T from './types'
import type { components } from './schema'

/** The backend's DTOs. Request bodies use these directly, e.g. `Schemas['UserCreateRequest']`. */
export type Schemas = components['schemas']

/** The schema leaves out `null`, so it is dropped from our side before comparing. */
type Clean<X> = X extends (infer I)[] ? Clean<I>[] : X extends object ? { [K in keyof X]: Clean<NonNullable<X[K]>> } : X

/** True when `Ours` fits `Theirs`; a set of enum values must also be complete, so a new backend status is noticed. */
type Fits<Ours, Theirs> = [Ours] extends [Theirs]
  ? [Theirs] extends [string]
    ? string extends Theirs ? true : [Theirs] extends [Ours] ? true : false
    : true
  : false

/** The fields of our type that the backend's reply does not have, or declares differently. */
type Mismatch<Ours, Theirs> = {
  [K in keyof Ours]-?: K extends keyof Theirs
    ? Fits<Clean<NonNullable<Ours[K]>>, NonNullable<Theirs[K]>> extends true ? never : K
    : K
}[keyof Ours]

/** A compile error on a line below names the fields that no longer match the backend. */
type Check<Fields extends never> = Fields

export type Contract = [
  Check<Mismatch<T.AuthResponse, Schemas['AuthResponse']>>,
  Check<Mismatch<T.CurrentUser, Schemas['CurrentUserResponse']>>,
  Check<Mismatch<T.User, Schemas['UserResponse']>>,
  Check<Mismatch<T.Organization, Schemas['OrganizationResponse']>>,
  Check<Mismatch<T.Batch, Schemas['BatchResponse']>>,
  Check<Mismatch<T.Course, Schemas['CourseResponse']>>,
  Check<Mismatch<T.DashboardOverview, Schemas['DashboardResponse']>>,
  Check<Mismatch<T.RoleDashboard, Schemas['RoleDashboardResponse']>>,
  Check<Mismatch<T.FinanceSummary, Schemas['FinanceSummaryResponse']>>,
  Check<Mismatch<T.FinanceDashboard, Schemas['FinanceDashboardResponse']>>,
  Check<Mismatch<T.FinanceReport, Schemas['FinanceReportResponse']>>,
  Check<Mismatch<T.AttendanceReport, Schemas['AttendanceReportResponse']>>,
  Check<Mismatch<T.LeadReport, Schemas['LeadReportResponse']>>,
  Check<Mismatch<T.LeadStats, Schemas['LeadStatsResponse']>>,
  Check<Mismatch<T.TrainerDashboard, Schemas['TrainerDashboard']>>,
  Check<Mismatch<T.StudentDashboard, Schemas['StudentDashboard']>>,
  Check<Mismatch<T.AttendanceSummary, Schemas['AttendanceSummaryResponse']>>,
  Check<Mismatch<T.SheetRow, Schemas['AttendanceSheetRow']>>,
  Check<Mismatch<T.AttendanceRecord, Schemas['AttendanceResponse']>>,
  Check<Mismatch<T.TimetableEntry, Schemas['TimetableResponse']>>,
  Check<Mismatch<T.Payment, Schemas['PaymentResponse']>>,
  Check<Mismatch<T.PageResponse<T.User>, Schemas['PageResponseUserResponse']>>,
  Check<Mismatch<T.EnrollmentReport, Schemas['EnrollmentReportResponse']>>,
  Check<Mismatch<T.ExamResult, Schemas['ExamResultResponse']>>,
  Check<Mismatch<T.Exam, Schemas['ExamResponse']>>,
  Check<Mismatch<T.Assignment, Schemas['AssignmentResponse']>>,
  Check<Mismatch<T.AssignmentSubmission, Schemas['AssignmentSubmissionResponse']>>,
  // The backend does not describe this reply; what can be created is the nearest check.
  Check<Mismatch<Omit<T.Material, 'id' | 'batchName' | 'courseName'>, Schemas['MaterialCreateRequest']>>,
  Check<Mismatch<T.Certificate, Schemas['CertificateResponse']>>,
  Check<Mismatch<T.CertificateVerification, Schemas['CertificateVerificationResponse']>>,
  Check<Mismatch<T.Enrollment, Schemas['EnrollmentResponse']>>,
  Check<Mismatch<T.Student, Schemas['StudentResponse']>>,
  Check<Mismatch<T.LeadConversion, Schemas['LeadConversionResponse']>>,
  Check<Mismatch<T.Lead, Schemas['LeadResponse']>>,
  Check<Mismatch<T.CounselorPerformance, Schemas['CounselorPerformance']>>,
  Check<Mismatch<T.TrainerPerformance, Schemas['TrainerPerformance']>>,
  Check<Mismatch<T.ActiveDay, Schemas['ActiveDay']>>,
  Check<Mismatch<T.FeeAccount, Schemas['FeeResponse']>>,
  Check<Mismatch<T.Notification, Schemas['NotificationResponse']>>,
  Check<Mismatch<T.AuditEntry, Schemas['AuditLogResponse']>>,
]
