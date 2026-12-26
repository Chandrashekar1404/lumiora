// Reply types, written by hand: the generated schema marks every reply field
// optional and drops null. contract.ts checks them against it at compile time.
// Request bodies use the generated types (`Schemas` in contract.ts).

export type Role =
  | 'SUPER_ADMIN' | 'ADMIN' | 'TEAM_LEADER' | 'TRAINER_QUALITY_MANAGER'
  | 'TRAINER' | 'STUDENT' | 'COUNSELOR' | 'ACCOUNTANT'

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED'

export type CurrentUser = {
  id: number
  email: string
  firstName: string
  lastName: string
  fullName: string
  phone: string | null
  role: Role
  status: UserStatus
  organizationId: number | null
  organizationName: string | null
  lastLoginAt: string | null
}

export type AuthResponse = {
  token: string
  refreshToken: string
  tokenType: string
  expiresIn: number
  email: string
  role: Role
  user: CurrentUser
}

/** Envelope every backend endpoint returns. */
export type ApiEnvelope<T> = {
  success: boolean
  message: string
  data?: T
  errors?: Record<string, string>
  timestamp: string
}

// ---- Dashboard (backend dashboard package) ----

export type BatchStatus = 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'CANCELLED'
export type EnrollmentStatus = 'ENROLLED' | 'COMPLETED' | 'DROPPED' | 'CANCELLED'
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY'
export type LeadStatus = 'NEW' | 'CONTACTED' | 'INTERESTED' | 'FOLLOW_UP' | 'CONVERTED' | 'LOST'

/** Status maps leave out statuses with no records. */
export type DashboardOverview = {
  scopeType: string
  organizationId: number | null
  totalOrganizations: number
  totalStudents: number
  totalTrainers: number
  totalCounselors: number
  totalAccountants: number
  totalCourses: number
  activeCourses: number
  /** Running today, by their dates. */
  activeBatches: number
  batchesByStatus: Partial<Record<BatchStatus, number>>
  enrollmentsByStatus: Partial<Record<EnrollmentStatus, number>>
  attendanceLast30Days: Partial<Record<AttendanceStatus, number>>
  attendancePercentageLast30Days: number | null
  leadsByStatus: Partial<Record<LeadStatus, number>>
  busiestBatches: { batchId: number; batchName: string; enrolled: number; capacity: number | null }[]
}

/** GET /api/dashboard/me. Only the section matching `role` is filled. */
export type RoleDashboard = {
  role: string
  unreadNotifications: number
  admin: DashboardOverview | null
  accountant: FinanceSummary | null
  counselor: LeadStats | null
  trainer: TrainerDashboard | null
  student: StudentDashboard | null
}

export type FinanceSummary = {
  organizationId: number | null
  totalFeeAccounts: number
  totalFees: number
  totalDiscount: number
  totalPayable: number
  totalPaid: number
  totalBalance: number
  pendingFeeAccounts: number
  partiallyPaidFeeAccounts: number
  paidFeeAccounts: number
  cancelledFeeAccounts: number
  overdueFeeAccounts: number
  overdueAmount: number
  successfulPayments: number
  successfulPaymentAmount: number
  cancelledPayments: number
  cancelledPaymentAmount: number
}

/** `monthlyCollections` covers 12 months, oldest first, and leaves out months without payments. */
export type FinanceReport = {
  /** Fee figures are as of today; payment figures belong to the period. */
  summary: FinanceSummary
  collectionsByMethod: { method: PaymentMethod; count: number; amount: number }[]
}

export type AttendanceReport = { summary: AttendanceSummary }

export type LeadReport = {
  totalLeads: number
  byStatus: Partial<Record<LeadStatus, number>>
  /** Share of converted among converted and lost leads; 0 when there are neither. */
  conversionPercentage: number
}

export type FinanceDashboard = {
  summary: FinanceSummary
  monthlyCollections: { year: number; month: number; amount: number }[]
}

export type LeadSource = 'WEBSITE' | 'WALK_IN' | 'REFERRAL' | 'SOCIAL_MEDIA' | 'PHONE' | 'ADVERTISEMENT' | 'OTHER'

/** `conversionRate` is the share of closed (converted or lost) leads; 0 when none are closed. */
export type LeadStats = {
  totalLeads: number
  byStatus: Partial<Record<LeadStatus, number>>
  bySource: Partial<Record<LeadSource, number>>
  followUpsDue: number
  conversionRate: number
}

export type TrainerDashboard = {
  /** Upcoming and ongoing batches. */
  activeBatches: number
  students: number
  upcomingExams: number
  submissionsToGrade: number
  todaysClasses: {
    batchId: number
    batchName: string
    startTime: string
    endTime: string
    room: string | null
    topic: string | null
  }[]
  attendancePendingToday: { batchId: number; batchName: string }[]
}

/** `attendancePercentage` is 0 when `totalSessions` is 0. */
export type AttendanceSummary = {
  totalSessions: number
  present: number
  absent: number
  late: number
  halfDay: number
  attendancePercentage: number
}

/** One student on GET /api/attendance/batch/{id}/sheet. `status` is null while nothing is recorded for the day. */
export type SheetRow = {
  studentId: number
  studentName: string
  studentEmail: string
  attendanceId: number | null
  status: AttendanceStatus | null
  remarks: string | null
}

export type AttendanceRecord = {
  id: number
  attendanceDate: string
  status: AttendanceStatus
  remarks: string | null
  batchId: number
  batchName: string
  studentId: number
}

export type StudentDashboard = {
  activeEnrollments: number
  attendance: AttendanceSummary
  outstandingFees: number
  nextFeeDueDate: string | null
  upcomingExams: number
  pendingAssignments: number
  certificates: number
}

export type DayOfWeek = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY'

/** GET /api/timetable and /api/timetable/me item (fields the frontend uses). Times are 'HH:mm:ss'. */
export type TimetableEntry = {
  id: number
  dayOfWeek: DayOfWeek
  startTime: string
  endTime: string
  room: string | null
  topic: string | null
  notes: string | null
  active: boolean
  batchId: number
  batchName: string
  batchStatus: BatchStatus
  batchStartDate: string
  batchEndDate: string
  courseName: string | null
  trainerName: string | null
}

export type PaymentMethod = 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'CHEQUE' | 'ONLINE' | 'OTHER'
export type PaymentStatus = 'SUCCESS' | 'CANCELLED'

/** GET /api/payments item (fields the frontend uses). */
export type Payment = {
  id: number
  receiptNumber: string
  feeAccountId: number
  studentName: string
  studentEmail: string
  batchName: string
  amount: number
  paymentDate: string
  paymentMethod: PaymentMethod
  referenceNumber: string | null
  installmentNumber: number | null
  notes: string | null
  status: PaymentStatus
  recordedBy: string | null
  /** Missing on older cancelled payments. */
  cancelledAt: string | null
  cancellationReason: string | null
  /** Set when the payment came through the online gateway. */
  gatewayPaymentId: string | null
}

export type PageResponse<T> = {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  first: boolean
  last: boolean
}

export type EnrollmentReport = { totalEnrollments: number; byStatus: Partial<Record<EnrollmentStatus, number>> }

export type ExamStatus = 'SCHEDULED' | 'ONGOING' | 'COMPLETED' | 'CANCELLED'

/** GET /api/exams and /api/exams/me item (fields the frontend uses). `examDate` is 'YYYY-MM-DD'. */
export type Exam = {
  id: number
  name: string
  description: string | null
  examDate: string
  maxMarks: number
  status: ExamStatus
  active: boolean
  batchId: number
  batchName: string
  courseName: string | null
}

/** `percentage` and `grade` are worked out by the backend when marks are saved. */
export type ExamResult = {
  id: number
  examId: number
  examName: string
  examDate: string
  maxMarks: number
  studentId: number
  studentName: string
  studentEmail: string
  marks: number
  percentage: number
  grade: string
  remarks: string | null
  active: boolean
  batchName: string | null
}

export type AssignmentStatus = 'OPEN' | 'CLOSED'

/** `dueDate` is a local date-time without a zone. */
export type Assignment = {
  id: number
  title: string
  description: string | null
  dueDate: string
  maxMarks: number
  resourceUrl: string | null
  status: AssignmentStatus
  batchId: number
  batchName: string
}

export type SubmissionStatus = 'SUBMITTED' | 'LATE' | 'GRADED'

/** The replies hold only active submissions. */
export type AssignmentSubmission = {
  id: number
  assignmentId: number
  assignmentTitle: string
  studentId: number
  studentName: string
  studentEmail: string
  submissionText: string | null
  fileUrl: string | null
  submittedAt: string
  status: SubmissionStatus
  marksAwarded: number | null
  feedback: string | null
}

export type MaterialType = 'PDF' | 'VIDEO' | 'DOCUMENT' | 'PRESENTATION' | 'LINK' | 'OTHER'

/** Without a batch it is for everyone in the course. */
export type Material = {
  id: number
  title: string
  description: string | null
  type: MaterialType
  resourceUrl: string
  batchId: number | null
  batchName: string | null
  courseName: string | null
}

export type CertificateStatus = 'ISSUED' | 'REVOKED'

/** The lists leave out revoked certificates. */
export type Certificate = {
  id: number
  certificateNumber: string
  issueDate: string
  achievement: string | null
  enrollmentId: number
  studentId: number
  studentName: string
  studentEmail: string
  courseName: string
  batchName: string
}

/** What anyone with the number may see. */
export type CertificateVerification = {
  certificateNumber: string
  valid: boolean
  status: CertificateStatus
  studentName: string
  courseName: string | null
  organizationName: string | null
  issueDate: string
  achievement: string | null
}

/** GET /api/leads item. */
export type Lead = {
  id: number
  firstName: string
  lastName: string | null
  email: string | null
  phone: string
  notes: string | null
  followUpDate: string | null
  status: LeadStatus
  source: LeadSource
  courseId: number | null
  courseName: string | null
  counselorId: number | null
  counselorName: string | null
  convertedAt: string | null
  lostReason: string | null
}

/** GET /api/fees item (fields the frontend uses). */
export type FeeAccount = {
  id: number
  enrollmentId: number
  studentName: string
  studentEmail: string
  batchName: string
  courseName: string | null
  totalAmount: number
  discountAmount: number
  /** The total less the discount. */
  payableAmount: number
  amountPaid: number
  balanceAmount: number
  dueDate: string | null
  /** Works out from today's date, so it is not a status of its own. */
  overdue: boolean
  status: FeeStatus
  /** False once cancelled. */
  active: boolean
}

export type FeeStatus = 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED'

/** GET /api/courses item. Only admins see inactive ones. */
export type Course = {
  id: number
  name: string
  code: string
  description: string | null
  duration: string | null
  fee: number | null
  active: boolean
}

/** GET /api/batches item. Dates are 'YYYY-MM-DD', times 'HH:mm:ss'. */
export type Batch = {
  id: number
  name: string
  code: string
  description: string | null
  startDate: string
  endDate: string
  schedule: string | null
  startTime: string
  endTime: string
  capacity: number
  enrolledCount: number
  availableSeats: number
  /** Set by hand: it does not follow the dates. */
  status: BatchStatus
  active: boolean
  courseId: number
  courseName: string
  trainerId: number | null
  trainerName: string | null
}

/** GET /api/enrollments item. */
export type Enrollment = {
  id: number
  enrollmentDate: string
  status: EnrollmentStatus
  notes: string | null
  batchId: number
  batchName: string
  batchCode: string
  courseId: number
  courseName: string
  studentId: number
  studentName: string
  studentEmail: string
  feeAccountId: number | null
}

/** GET /api/students item, as far as the pages use it. */
export type Student = { id: number; fullName: string; email: string; phone: string | null }

/** POST /api/leads/{id}/convert. */
export type LeadConversion = {
  leadId: number
  studentId: number
  studentName: string
  batchName: string
  feeAccountId: number | null
  feePayable: number | null
}

/** GET /api/organizations item. */
export type Organization = {
  id: number
  name: string
  code: string
  email: string | null
  phone: string | null
  address: string | null
  active: boolean
  createdAt: string
}

/** GET /api/users item. `locked` is a temporary lockout after failed sign-ins; `status` stays ACTIVE. */
export type User = {
  id: number
  firstName: string
  lastName: string | null
  fullName: string
  email: string
  phone: string | null
  role: Role
  status: UserStatus
  locked: boolean
  organizationId: number | null
  organizationName: string | null
  lastLoginAt: string | null
  createdAt: string
}

export type AuditAction =
  | 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT' | 'VIEW' | 'DOWNLOAD' | 'UPLOAD' | 'PAYMENT'
  | 'STATUS_CHANGE' | 'EXPORT' | 'LOGIN_FAILED' | 'PASSWORD_CHANGE' | 'PASSWORD_RESET' | 'CONVERT'

/** GET /api/notifications item (fields the frontend uses). */
export type Notification = {
  id: number
  title: string
  message: string
  type:
    | 'GENERAL' | 'ANNOUNCEMENT' | 'BATCH' | 'ATTENDANCE' | 'FEE' | 'PAYMENT' | 'LEAD' | 'SYSTEM' | 'ENROLLMENT'
    | 'EXAM' | 'ASSIGNMENT' | 'CERTIFICATE'
  read: boolean
  createdAt: string
}

/** GET /api/audit-logs item (fields the frontend uses). */
export type AuditEntry = {
  id: number
  actorUserId: number | null
  actorEmail: string | null
  action: AuditAction
  entityType: string | null
  entityId: number | null
  organizationId: number | null
  details: string | null
  createdAt: string
}

/** Open leads and overdue follow-ups are as of today, the rest is from the period. Nothing converted or lost: no rate. */
export type CounselorPerformance = {
  counselorId: number
  name: string
  active: boolean
  openLeads: number
  overdueFollowUps: number
  received: number
  converted: number
  lost: number
  conversionRate: number | null
  activeMinutes: number
}

/** Batches, students and submissions are as of today, the rest is from the period. Nothing to measure: null. */
export type TrainerPerformance = {
  trainerId: number
  name: string
  active: boolean
  activeBatches: number
  students: number
  submissionsToGrade: number
  classesRecorded: number
  attendancePercentage: number | null
  averageResult: number | null
}

export type ActiveDay = { date: string; minutes: number; firstAt: string; lastAt: string }
