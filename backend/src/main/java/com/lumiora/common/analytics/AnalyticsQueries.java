package com.lumiora.common.analytics;

import com.lumiora.attendance.entity.AttendanceStatus;
import com.lumiora.batch.entity.BatchStatus;
import com.lumiora.enrollment.entity.EnrollmentStatus;
import com.lumiora.lead.entity.LeadStatus;
import com.lumiora.timetable.entity.TimetableEntry;

import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Aggregate queries for dashboards and reports. Everything is counted in the
 * database; a null organizationId means "all organizations". Date filters
 * are inclusive and optional.
 */
@Repository
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AnalyticsQueries {

    private final EntityManager entityManager;

    // ------------------------------------------------------------------
    // Organization-wide counts
    // ------------------------------------------------------------------

    public long organizations() {
        return count("SELECT COUNT(o) FROM Organization o WHERE o.active = true", Map.of());
    }

    public long usersWithRole(Long organizationId, String role) {
        return count("""
                SELECT COUNT(u) FROM User u
                WHERE u.role.name = :role
                  AND u.status = com.lumiora.entity.auth.UserStatus.ACTIVE
                  AND (:org IS NULL OR u.organization.id = :org)
                """, params(organizationId).with("role", role));
    }

    public long courses(Long organizationId, boolean activeOnly) {
        return count("""
                SELECT COUNT(c) FROM Course c
                WHERE (:org IS NULL OR c.organization.id = :org)
                  AND (:activeOnly = false OR c.active = true)
                """, params(organizationId).with("activeOnly", activeOnly));
    }

    public Map<BatchStatus, Long> batchesByStatus(Long organizationId) {
        return groupCount(BatchStatus.class, """
                SELECT b.status, COUNT(b) FROM Batch b
                WHERE b.active = true AND (:org IS NULL OR b.organization.id = :org)
                GROUP BY b.status
                """, params(organizationId));
    }

    /** Batches whose dates include today; their status only changes by hand, so it just rules batches out. */
    public long runningBatches(Long organizationId) {
        return count("""
                SELECT COUNT(b) FROM Batch b
                WHERE b.active = true
                  AND b.startDate <= :today AND b.endDate >= :today
                  AND b.status <> com.lumiora.batch.entity.BatchStatus.COMPLETED
                  AND b.status <> com.lumiora.batch.entity.BatchStatus.CANCELLED
                  AND (:org IS NULL OR b.organization.id = :org)
                """, params(organizationId).with("today", LocalDate.now()));
    }

    public Map<EnrollmentStatus, Long> enrollmentsByStatus(Long organizationId, LocalDate from, LocalDate to) {
        return groupCount(EnrollmentStatus.class, """
                SELECT e.status, COUNT(e) FROM Enrollment e
                WHERE (:org IS NULL OR e.organization.id = :org)
                  AND (:fromDate IS NULL OR e.enrollmentDate >= :fromDate)
                  AND (:toDate IS NULL OR e.enrollmentDate <= :toDate)
                GROUP BY e.status
                """, params(organizationId).with("fromDate", from).with("toDate", to));
    }

    public Map<AttendanceStatus, Long> attendanceByStatus(Long organizationId, LocalDate from, LocalDate to) {
        return groupCount(AttendanceStatus.class, """
                SELECT a.status, COUNT(a) FROM Attendance a
                WHERE (:org IS NULL OR a.organization.id = :org)
                  AND (:fromDate IS NULL OR a.attendanceDate >= :fromDate)
                  AND (:toDate IS NULL OR a.attendanceDate <= :toDate)
                GROUP BY a.status
                """, params(organizationId).with("fromDate", from).with("toDate", to));
    }

    public Map<LeadStatus, Long> leadsByStatus(Long organizationId, LocalDate from, LocalDate to) {
        return groupCount(LeadStatus.class, """
                SELECT l.status, COUNT(l) FROM Lead l
                WHERE l.active = true
                  AND (:org IS NULL OR l.organization.id = :org)
                  AND (:fromTime IS NULL OR l.createdAt >= :fromTime)
                  AND (:toTime IS NULL OR l.createdAt < :toTime)
                GROUP BY l.status
                """, params(organizationId).with("fromTime", startOf(from)).with("toTime", endOf(to)));
    }

    /** Rows of [batch id, batch name, enrolled count, capacity] for the largest batches. */
    public List<Object[]> batchUtilisation(Long organizationId, int limit) {
        return entityManager.createQuery("""
                        SELECT b.id, b.name, COUNT(e), b.capacity FROM Batch b
                        LEFT JOIN Enrollment e ON e.batch = b
                             AND e.status = com.lumiora.enrollment.entity.EnrollmentStatus.ENROLLED
                        WHERE b.active = true
                          AND b.status IN (com.lumiora.batch.entity.BatchStatus.UPCOMING,
                                           com.lumiora.batch.entity.BatchStatus.ONGOING)
                          AND (:org IS NULL OR b.organization.id = :org)
                        GROUP BY b.id, b.name, b.capacity
                        ORDER BY COUNT(e) DESC
                        """, Object[].class)
                .setParameter("org", organizationId)
                .setMaxResults(limit)
                .getResultList();
    }

    // ------------------------------------------------------------------
    // Trainer
    // ------------------------------------------------------------------

    public long trainerActiveBatches(Long trainerId) {
        return count("""
                SELECT COUNT(b) FROM Batch b
                WHERE b.trainer.id = :trainer AND b.active = true
                  AND b.status IN (com.lumiora.batch.entity.BatchStatus.UPCOMING,
                                   com.lumiora.batch.entity.BatchStatus.ONGOING)
                """, Map.of("trainer", trainerId));
    }

    public long trainerStudents(Long trainerId) {
        return count("""
                SELECT COUNT(DISTINCT e.student.id) FROM Enrollment e
                WHERE e.batch.trainer.id = :trainer AND e.batch.active = true
                  AND e.status = com.lumiora.enrollment.entity.EnrollmentStatus.ENROLLED
                """, Map.of("trainer", trainerId));
    }

    public List<TimetableEntry> trainerClassesOn(Long trainerId, DayOfWeek day) {
        return entityManager.createQuery("""
                        SELECT t FROM TimetableEntry t JOIN FETCH t.batch b
                        WHERE b.trainer.id = :trainer AND t.active = true AND b.active = true
                          AND t.dayOfWeek = :day
                          AND b.startDate <= :today AND b.endDate >= :today
                        ORDER BY t.startTime
                        """, TimetableEntry.class)
                .setParameter("trainer", trainerId)
                .setParameter("day", day)
                .setParameter("today", LocalDate.now())
                .getResultList();
    }

    /** Running batches of the trainer that have no attendance recorded for the date. */
    public List<Object[]> trainerBatchesMissingAttendance(Long trainerId, LocalDate date) {
        return entityManager.createQuery("""
                        SELECT b.id, b.name FROM Batch b
                        WHERE b.trainer.id = :trainer AND b.active = true
                          AND b.startDate <= :date AND b.endDate >= :date
                          AND b.status <> com.lumiora.batch.entity.BatchStatus.CANCELLED
                          AND NOT EXISTS (SELECT 1 FROM Attendance a WHERE a.batch = b AND a.attendanceDate = :date)
                        ORDER BY b.name
                        """, Object[].class)
                .setParameter("trainer", trainerId)
                .setParameter("date", date)
                .getResultList();
    }

    public long trainerUpcomingExams(Long trainerId) {
        return count("""
                SELECT COUNT(x) FROM Exam x
                WHERE x.batch.trainer.id = :trainer AND x.active = true
                  AND x.examDate >= :today
                  AND x.status = com.lumiora.exam.entity.ExamStatus.SCHEDULED
                """, Map.of("trainer", trainerId, "today", LocalDate.now()));
    }

    public long trainerSubmissionsToGrade(Long trainerId) {
        return count("""
                SELECT COUNT(s) FROM AssignmentSubmission s
                WHERE s.assignment.batch.trainer.id = :trainer AND s.active = true
                  AND s.status <> com.lumiora.assignment.entity.SubmissionStatus.GRADED
                """, Map.of("trainer", trainerId));
    }

    // ------------------------------------------------------------------
    // Student
    // ------------------------------------------------------------------

    public long studentActiveEnrollments(Long studentId) {
        return count("""
                SELECT COUNT(e) FROM Enrollment e
                WHERE e.student.id = :student
                  AND e.status = com.lumiora.enrollment.entity.EnrollmentStatus.ENROLLED
                """, Map.of("student", studentId));
    }

    public BigDecimal studentOutstandingBalance(Long studentId) {
        Object value = entityManager.createQuery("""
                        SELECT COALESCE(SUM(f.balanceAmount), 0) FROM FeeAccount f
                        WHERE f.enrollment.student.id = :student AND f.active = true
                        """)
                .setParameter("student", studentId)
                .getSingleResult();
        return value instanceof BigDecimal decimal ? decimal : new BigDecimal(value.toString());
    }

    public LocalDate studentNextFeeDueDate(Long studentId) {
        return entityManager.createQuery("""
                        SELECT MIN(f.dueDate) FROM FeeAccount f
                        WHERE f.enrollment.student.id = :student AND f.active = true AND f.balanceAmount > 0
                        """, LocalDate.class)
                .setParameter("student", studentId)
                .getSingleResult();
    }

    public long studentUpcomingExams(Long studentId) {
        return count("""
                SELECT COUNT(x) FROM Exam x
                WHERE x.active = true AND x.examDate >= :today
                  AND x.status = com.lumiora.exam.entity.ExamStatus.SCHEDULED
                  AND EXISTS (SELECT 1 FROM Enrollment e
                              WHERE e.batch = x.batch AND e.student.id = :student
                                AND e.status = com.lumiora.enrollment.entity.EnrollmentStatus.ENROLLED)
                """, Map.of("student", studentId, "today", LocalDate.now()));
    }

    public long studentPendingAssignments(Long studentId) {
        return count("""
                SELECT COUNT(a) FROM Assignment a
                WHERE a.active = true
                  AND a.status = com.lumiora.assignment.entity.AssignmentStatus.OPEN
                  AND EXISTS (SELECT 1 FROM Enrollment e
                              WHERE e.batch = a.batch AND e.student.id = :student
                                AND e.status = com.lumiora.enrollment.entity.EnrollmentStatus.ENROLLED)
                  AND NOT EXISTS (SELECT 1 FROM AssignmentSubmission s
                                  WHERE s.assignment = a AND s.student.id = :student AND s.active = true)
                """, Map.of("student", studentId));
    }

    public long studentCertificates(Long studentId) {
        return count("""
                SELECT COUNT(c) FROM Certificate c
                WHERE c.student.id = :student AND c.active = true
                  AND c.status = com.lumiora.certificate.entity.CertificateStatus.ISSUED
                """, Map.of("student", studentId));
    }

    public Map<AttendanceStatus, Long> studentAttendance(Long studentId) {
        return groupCount(AttendanceStatus.class, """
                SELECT a.status, COUNT(a) FROM Attendance a
                WHERE a.student.id = :student
                GROUP BY a.status
                """, Map.of("student", studentId));
    }

    public long unreadNotifications(Long userId) {
        return count("""
                SELECT COUNT(n) FROM Notification n
                WHERE n.recipient.id = :user AND n.read = false AND n.active = true
                """, Map.of("user", userId));
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private long count(String jpql, Map<String, ?> parameters) {
        TypedQuery<Long> query = entityManager.createQuery(jpql, Long.class);
        parameters.forEach(query::setParameter);
        Long result = query.getSingleResult();
        return result == null ? 0 : result;
    }

    private <E extends Enum<E>> Map<E, Long> groupCount(Class<E> type, String jpql, Map<String, ?> parameters) {
        TypedQuery<Object[]> query = entityManager.createQuery(jpql, Object[].class);
        parameters.forEach(query::setParameter);
        Map<E, Long> result = new EnumMap<>(type);
        for (E value : type.getEnumConstants()) {
            result.put(value, 0L);
        }
        for (Object[] row : query.getResultList()) {
            result.put(type.cast(row[0]), (Long) row[1]);
        }
        return result;
    }

    private static Params params(Long organizationId) {
        Params params = new Params();
        params.put("org", organizationId);
        return params;
    }

    private static LocalDateTime startOf(LocalDate date) {
        return date == null ? null : date.atStartOfDay();
    }

    private static LocalDateTime endOf(LocalDate date) {
        return date == null ? null : date.plusDays(1).atStartOfDay();
    }

    /** HashMap that allows null values (Map.of does not) with a fluent "with". */
    private static final class Params extends java.util.HashMap<String, Object> {
        Params with(String key, Object value) {
            put(key, value);
            return this;
        }
    }
}
