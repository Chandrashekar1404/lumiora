import type { DashboardOverview } from '../api/types'

/** A complete admin overview, as GET /api/dashboard/me returns it. */
export const overview: DashboardOverview = {
  scopeType: 'ORGANIZATION', organizationId: 1, totalOrganizations: 1,
  totalStudents: 412, totalTrainers: 12, totalCounselors: 3, totalAccountants: 2, totalCourses: 8, activeCourses: 6,
  batchesByStatus: { ONGOING: 9, UPCOMING: 3 },
  enrollmentsByStatus: { ENROLLED: 380 },
  attendanceLast30Days: { PRESENT: 900 },
  attendancePercentageLast30Days: 86.43,
  leadsByStatus: { NEW: 48, CONTACTED: 31, INTERESTED: 20, FOLLOW_UP: 19, CONVERTED: 12, LOST: 10 },
  busiestBatches: [],
}
