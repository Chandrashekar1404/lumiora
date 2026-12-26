package com.lumiora.performance.service;

import com.lumiora.attendance.dto.AttendanceSummaryResponse;
import com.lumiora.attendance.entity.AttendanceStatus;
import com.lumiora.entity.auth.User;
import com.lumiora.performance.dto.PerformancePeriod;

import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Figures per person, each from one grouped query however many people there are.
 * People without a figure are missing from its map. A null organization means all of them.
 */
@Repository
@RequiredArgsConstructor
class PerformanceQueries {

    private static final String OPEN_LEAD = """
            l.active = true
              AND l.status <> com.lumiora.lead.entity.LeadStatus.CONVERTED
              AND l.status <> com.lumiora.lead.entity.LeadStatus.LOST
            """;

    private static final String RUNNING_BATCH = """
            b.active = true
              AND b.startDate <= :today AND b.endDate >= :today
              AND b.status <> com.lumiora.batch.entity.BatchStatus.COMPLETED
              AND b.status <> com.lumiora.batch.entity.BatchStatus.CANCELLED
            """;

    private final EntityManager entityManager;

    List<User> people(Long organizationId, String role) {
        return entityManager.createQuery("""
                        SELECT u FROM User u
                        WHERE u.role.name = :role AND (:org IS NULL OR u.organization.id = :org)
                        ORDER BY u.firstName, u.lastName, u.id
                        """, User.class)
                .setParameter("role", role)
                .setParameter("org", organizationId)
                .getResultList();
    }

    // ---------------- Counselors ----------------

    Map<Long, Long> openLeads(Long organizationId) {
        return counts("SELECT l.counselor.id, COUNT(l) FROM Lead l WHERE " + OPEN_LEAD
                + " AND (:org IS NULL OR l.organization.id = :org) GROUP BY l.counselor.id", organizationId, Map.of());
    }

    Map<Long, Long> overdueFollowUps(Long organizationId, LocalDate today) {
        return counts("SELECT l.counselor.id, COUNT(l) FROM Lead l WHERE " + OPEN_LEAD
                + " AND l.followUpDate < :today AND (:org IS NULL OR l.organization.id = :org) GROUP BY l.counselor.id",
                organizationId, Map.of("today", today));
    }

    Map<Long, Long> leadsReceived(Long organizationId, PerformancePeriod period) {
        return leadsDated("assignedAt", organizationId, period);
    }

    Map<Long, Long> leadsConverted(Long organizationId, PerformancePeriod period) {
        return leadsDated("convertedAt", organizationId, period);
    }

    Map<Long, Long> leadsLost(Long organizationId, PerformancePeriod period) {
        return leadsDated("lostAt", organizationId, period);
    }

    Map<Long, Long> activeMinutes(Long organizationId, PerformancePeriod period) {
        return counts("""
                SELECT d.user.id, SUM(d.activeMinutes) FROM ActivityDay d
                WHERE d.activityDate BETWEEN :from AND :to
                  AND (:org IS NULL OR d.user.organization.id = :org)
                GROUP BY d.user.id
                """, organizationId, Map.of("from", period.from(), "to", period.to()));
    }

    /** {@code dateField} is always a constant of this class, never input. */
    private Map<Long, Long> leadsDated(String dateField, Long organizationId, PerformancePeriod period) {
        return counts("""
                SELECT l.counselor.id, COUNT(l) FROM Lead l
                WHERE l.active = true AND l.%1$s >= :start AND l.%1$s < :end
                  AND (:org IS NULL OR l.organization.id = :org)
                GROUP BY l.counselor.id
                """.formatted(dateField), organizationId, Map.of("start", period.start(), "end", period.end()));
    }

    // ---------------- Trainers ----------------

    Map<Long, Long> runningBatches(Long organizationId, LocalDate today) {
        return counts("SELECT b.trainer.id, COUNT(b) FROM Batch b WHERE " + RUNNING_BATCH
                + " AND (:org IS NULL OR b.organization.id = :org) GROUP BY b.trainer.id",
                organizationId, Map.of("today", today));
    }

    Map<Long, Long> students(Long organizationId, LocalDate today) {
        return counts("SELECT b.trainer.id, COUNT(DISTINCT e.student.id) FROM Enrollment e JOIN e.batch b WHERE "
                + RUNNING_BATCH + """
                  AND e.status = com.lumiora.enrollment.entity.EnrollmentStatus.ENROLLED
                  AND (:org IS NULL OR b.organization.id = :org)
                GROUP BY b.trainer.id
                """, organizationId, Map.of("today", today));
    }

    Map<Long, Long> submissionsToGrade(Long organizationId) {
        return counts("""
                SELECT s.assignment.batch.trainer.id, COUNT(s) FROM AssignmentSubmission s
                WHERE s.active = true AND s.assignment.active = true
                  AND s.status <> com.lumiora.assignment.entity.SubmissionStatus.GRADED
                  AND (:org IS NULL OR s.organization.id = :org)
                GROUP BY s.assignment.batch.trainer.id
                """, organizationId, Map.of());
    }

    /** A class is one batch on one day. */
    Map<Long, Long> classesRecorded(Long organizationId, PerformancePeriod period) {
        return counts("""
                SELECT a.markedBy.id, COUNT(DISTINCT CONCAT(CAST(a.batch.id AS string), ' ', CAST(a.attendanceDate AS string)))
                FROM Attendance a
                WHERE a.attendanceDate BETWEEN :from AND :to
                  AND (:org IS NULL OR a.organization.id = :org)
                GROUP BY a.markedBy.id
                """, organizationId, Map.of("from", period.from(), "to", period.to()));
    }

    Map<Long, BigDecimal> attendancePercentages(Long organizationId, PerformancePeriod period) {
        Map<Long, Map<AttendanceStatus, Long>> byTrainer = new HashMap<>();
        for (Object[] row : rows("""
                SELECT a.batch.trainer.id, a.status, COUNT(a) FROM Attendance a
                WHERE a.attendanceDate BETWEEN :from AND :to
                  AND (:org IS NULL OR a.organization.id = :org)
                GROUP BY a.batch.trainer.id, a.status
                """, organizationId, Map.of("from", period.from(), "to", period.to()))) {
            byTrainer.computeIfAbsent((Long) row[0], id -> new EnumMap<>(AttendanceStatus.class))
                    .put((AttendanceStatus) row[1], (Long) row[2]);
        }
        Map<Long, BigDecimal> result = new HashMap<>();
        byTrainer.forEach((trainerId, counts) -> result.put(trainerId, AttendanceSummaryResponse.of(
                counts.getOrDefault(AttendanceStatus.PRESENT, 0L),
                counts.getOrDefault(AttendanceStatus.ABSENT, 0L),
                counts.getOrDefault(AttendanceStatus.LATE, 0L),
                counts.getOrDefault(AttendanceStatus.HALF_DAY, 0L)).attendancePercentage()));
        return result;
    }

    Map<Long, BigDecimal> averageResults(Long organizationId, PerformancePeriod period) {
        Map<Long, BigDecimal> result = new HashMap<>();
        for (Object[] row : rows("""
                SELECT r.exam.batch.trainer.id, AVG(r.percentage) FROM ExamResult r
                WHERE r.active = true AND r.exam.active = true
                  AND r.exam.examDate BETWEEN :from AND :to
                  AND (:org IS NULL OR r.organization.id = :org)
                GROUP BY r.exam.batch.trainer.id
                """, organizationId, Map.of("from", period.from(), "to", period.to()))) {
            result.put((Long) row[0], new BigDecimal(row[1].toString()).setScale(2, RoundingMode.HALF_UP));
        }
        return result;
    }

    // ---------------- Helpers ----------------

    private Map<Long, Long> counts(String jpql, Long organizationId, Map<String, ?> parameters) {
        Map<Long, Long> result = new HashMap<>();
        for (Object[] row : rows(jpql, organizationId, parameters)) {
            result.put((Long) row[0], (Long) row[1]);
        }
        return result;
    }

    private List<Object[]> rows(String jpql, Long organizationId, Map<String, ?> parameters) {
        TypedQuery<Object[]> query = entityManager.createQuery(jpql, Object[].class).setParameter("org", organizationId);
        parameters.forEach(query::setParameter);
        return query.getResultList();
    }
}
