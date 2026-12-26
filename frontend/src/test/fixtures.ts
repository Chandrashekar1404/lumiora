import type { Assignment, AssignmentSubmission, AttendanceRecord, Batch, Certificate, CounselorPerformance, Course, DashboardOverview, Enrollment, Exam, ExamResult, Lead, FeeAccount, LeadStats, Material, Organization, Payment, PageResponse, TimetableEntry, TrainerPerformance, User } from '../api/types'

/** A complete admin overview, as GET /api/dashboard/me returns it. */
export const overview: DashboardOverview = {
  scopeType: 'ORGANIZATION', organizationId: 1, totalOrganizations: 1,
  totalStudents: 412, totalTrainers: 12, totalCounselors: 3, totalAccountants: 2, totalCourses: 8, activeCourses: 6,
  activeBatches: 9, batchesByStatus: { ONGOING: 7, UPCOMING: 3 },
  enrollmentsByStatus: { ENROLLED: 380 },
  attendanceLast30Days: { PRESENT: 900 },
  attendancePercentageLast30Days: 86.43,
  leadsByStatus: { NEW: 48, CONTACTED: 31, INTERESTED: 20, FOLLOW_UP: 19, CONVERTED: 12, LOST: 10 },
  busiestBatches: [],
}

/** A counselor's own pipeline figures, as GET /api/dashboard/me returns them. */
export const leadStats: LeadStats = {
  totalLeads: 40,
  byStatus: { NEW: 6, CONTACTED: 10, INTERESTED: 8, FOLLOW_UP: 8, CONVERTED: 5, LOST: 3 },
  bySource: { WEBSITE: 40 },
  followUpsDue: 3,
  conversionRate: 62.5,
}

/** One user of organization 1, as GET /api/users returns them. */
export const makeUser = (extra: Partial<User> = {}): User => ({
  id: 7, firstName: 'Asha', lastName: 'Reddy', fullName: 'Asha Reddy', email: 'asha@demo.in', phone: '9876543210',
  role: 'TRAINER', status: 'ACTIVE', locked: false, organizationId: 1, organizationName: 'Demo Institute',
  lastLoginAt: '2026-12-20T09:15:00', createdAt: '2026-11-01T10:00:00', ...extra,
})

export const makeOrganization = (extra: Partial<Organization> = {}): Organization => ({
  id: 1, name: 'Demo Institute', code: 'DEMO', email: 'office@demo.in', phone: '0401234567', address: 'Hyderabad',
  active: true, createdAt: '2026-10-01T10:00:00', ...extra,
})

export const makeCourse = (extra: Partial<Course> = {}): Course => ({
  id: 1, name: 'Full Stack Java', code: 'JAVA-FS', description: null, duration: '6 months', fee: 35000, active: true, ...extra,
})

export const makeBatch = (extra: Partial<Batch> = {}): Batch => ({
  id: 1, name: 'Morning Batch', code: 'JAVA-M1', description: null, startDate: '2027-01-05', endDate: '2027-04-30', schedule: null,
  startTime: '10:00:00', endTime: '13:00:00', capacity: 20, enrolledCount: 12, availableSeats: 8, status: 'UPCOMING', active: true,
  courseId: 1, courseName: 'Full Stack Java', trainerId: 7, trainerName: 'Asha Reddy', ...extra,
})

export const makeLead = (extra: Partial<Lead> = {}): Lead => ({
  id: 1, firstName: 'Kiran', lastName: 'Das', email: 'kiran@demo.in', phone: '9000011111', notes: null, followUpDate: '2027-01-05',
  status: 'NEW', source: 'WALK_IN', courseId: 1, courseName: 'Full Stack Java', counselorId: 21, counselorName: 'Anita Counselor',
  convertedAt: null, lostReason: null, ...extra,
})

export const makeEnrollment = (extra: Partial<Enrollment> = {}): Enrollment => ({
  id: 1, enrollmentDate: '2026-12-10', status: 'ENROLLED', notes: null, batchId: 1, batchName: 'Morning Batch', batchCode: 'JAVA-M1',
  courseId: 1, courseName: 'Full Stack Java', studentId: 30, studentName: 'Meena Rao', studentEmail: 'meena@demo.in', feeAccountId: 5, ...extra,
})

export const makeClass = (extra: Partial<TimetableEntry> = {}): TimetableEntry => ({
  id: 1, dayOfWeek: 'MONDAY', startTime: '10:00:00', endTime: '12:00:00', room: 'Lab 2', topic: 'Streams', notes: null, active: true,
  batchId: 1, batchName: 'Morning Batch', batchStatus: 'ONGOING', batchStartDate: '2026-12-01', batchEndDate: '2027-04-30',
  courseName: 'Full Stack Java', trainerName: 'Asha Reddy', ...extra,
})

export const makeAttendance = (extra: Partial<AttendanceRecord> = {}): AttendanceRecord => ({
  id: 1, attendanceDate: '2026-12-15', status: 'PRESENT', remarks: null, batchId: 1, batchName: 'Morning Batch', studentId: 30, ...extra,
})

export const makeExam = (extra: Partial<Exam> = {}): Exam => ({
  id: 1, name: 'Midterm', description: null, examDate: '2026-12-20', maxMarks: 100, status: 'SCHEDULED', active: true,
  batchId: 1, batchName: 'Morning Batch', courseName: 'Full Stack Java', ...extra,
})

export const makeResult = (extra: Partial<ExamResult> = {}): ExamResult => ({
  id: 1, examId: 1, examName: 'Midterm', examDate: '2026-12-10', maxMarks: 100, studentId: 30, studentName: 'Anil Rao',
  studentEmail: 's30@demo.in', marks: 72.5, percentage: 72.5, grade: 'B', remarks: null, active: true, batchName: 'Morning Batch', ...extra,
})

export const makeAssignment = (extra: Partial<Assignment> = {}): Assignment => ({
  id: 1, title: 'Build a form', description: null, dueDate: '2026-12-20T18:00:00', maxMarks: 50, resourceUrl: null, status: 'OPEN',
  batchId: 1, batchName: 'Morning Batch', ...extra,
})

export const makeSubmission = (extra: Partial<AssignmentSubmission> = {}): AssignmentSubmission => ({
  id: 5, assignmentId: 1, assignmentTitle: 'Build a form', studentId: 30, studentName: 'Anil Rao', studentEmail: 's30@demo.in',
  submissionText: 'My answer', fileUrl: null, submittedAt: '2026-12-15T10:00:00', status: 'SUBMITTED', marksAwarded: null, feedback: null, ...extra,
})

export const makeMaterial = (extra: Partial<Material> = {}): Material => ({
  id: 1, title: 'React notes', description: null, type: 'PDF', resourceUrl: 'https://example.com/react', batchId: 1, batchName: 'Morning Batch',
  courseName: 'Full Stack Java', ...extra,
})

export const makeCertificate = (extra: Partial<Certificate> = {}): Certificate => ({
  id: 1, certificateNumber: 'LUM-2026-ABC123DEF456', issueDate: '2026-12-20', achievement: 'With distinction', enrollmentId: 1, studentId: 30,
  studentName: 'Meena Rao', studentEmail: 'meena@demo.in', courseName: 'Full Stack Java', batchName: 'Morning Batch', ...extra,
})

export const makeFee = (extra: Partial<FeeAccount> = {}): FeeAccount => ({
  id: 5, enrollmentId: 1, studentName: 'Meena Rao', studentEmail: 'meena@demo.in', batchName: 'Morning Batch', courseName: 'Full Stack Java',
  totalAmount: 36000, discountAmount: 1000, payableAmount: 35000, amountPaid: 5000, balanceAmount: 30000, dueDate: '2027-01-10', overdue: false,
  status: 'PARTIALLY_PAID', active: true, ...extra,
})

export const makePayment = (extra: Partial<Payment> = {}): Payment => ({
  id: 9, receiptNumber: 'RCPT-2026-000009', feeAccountId: 5, studentName: 'Meena Rao', studentEmail: 'meena@demo.in', batchName: 'Morning Batch',
  amount: 5000, paymentDate: '2026-12-20', paymentMethod: 'UPI', referenceNumber: 'UPI-77', installmentNumber: 1, notes: null, status: 'SUCCESS',
  recordedBy: 'Asha Accounts', cancelledAt: null, cancellationReason: null, gatewayPaymentId: null, ...extra,
})

/** `content` as one page of a longer list. */
export const pageOf = <T>(content: T[], extra: Partial<PageResponse<T>> = {}): PageResponse<T> => ({
  content, page: 0, size: 20, totalElements: content.length, totalPages: content.length ? 1 : 0, first: true, last: true, ...extra,
})

export const makeCounselorPerformance = (extra: Partial<CounselorPerformance> = {}): CounselorPerformance => ({
  counselorId: 21, name: 'Anita Counselor', active: true, openLeads: 4, overdueFollowUps: 1, received: 6, converted: 2, lost: 1,
  conversionRate: 66.67, activeMinutes: 200, ...extra,
})

export const makeTrainerPerformance = (extra: Partial<TrainerPerformance> = {}): TrainerPerformance => ({
  trainerId: 7, name: 'Asha Reddy', active: true, activeBatches: 2, students: 25, submissionsToGrade: 3, classesRecorded: 12,
  attendancePercentage: 87.5, averageResult: 72.25, ...extra,
})
