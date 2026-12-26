package com.lumiora.fee.repository;

import com.lumiora.fee.entity.FeeAccount;
import com.lumiora.fee.entity.FeeStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface FeeAccountRepository extends JpaRepository<FeeAccount, Long> {


    @EntityGraph(attributePaths = {"organization", "enrollment", "enrollment.student", "enrollment.batch", "enrollment.batch.course"})
    List<FeeAccount> findAll();

    @EntityGraph(attributePaths = {"organization", "enrollment", "enrollment.student", "enrollment.batch", "enrollment.batch.course"})
    Optional<FeeAccount> findById(Long id);

    @EntityGraph(attributePaths = {"organization", "enrollment", "enrollment.student", "enrollment.batch", "enrollment.batch.course"})
    List<FeeAccount> findAllByOrganization_Id(Long organizationId);

    @EntityGraph(attributePaths = {"organization", "enrollment", "enrollment.student", "enrollment.batch", "enrollment.batch.course"})
    Optional<FeeAccount> findByIdAndOrganization_Id(Long id, Long organizationId);

    boolean existsByEnrollment_IdAndOrganization_Id(Long enrollmentId, Long organizationId);

    @EntityGraph(attributePaths = {"organization", "enrollment", "enrollment.student", "enrollment.batch", "enrollment.batch.course"})
    Optional<FeeAccount> findByEnrollment_IdAndOrganization_Id(Long enrollmentId, Long organizationId);

    @EntityGraph(attributePaths = {"organization", "enrollment", "enrollment.student", "enrollment.batch", "enrollment.batch.course"})
    List<FeeAccount> findAllByOrganization_IdAndEnrollment_Student_Id(Long organizationId, Long studentId);

    @EntityGraph(attributePaths = {"organization", "enrollment", "enrollment.student", "enrollment.batch", "enrollment.batch.course"})
    List<FeeAccount> findAllByEnrollment_Student_IdOrderByDueDateAsc(Long studentId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT f FROM FeeAccount f WHERE f.id = :id")
    Optional<FeeAccount> findByIdForUpdate(@Param("id") Long id);

    @EntityGraph(attributePaths = {"organization", "enrollment", "enrollment.student", "enrollment.batch", "enrollment.batch.course"})
    @Query("""
            SELECT f FROM FeeAccount f
            WHERE (:organizationId IS NULL OR f.organization.id = :organizationId)
              AND (:status IS NULL OR f.status = :status)
              AND (:studentId IS NULL OR f.enrollment.student.id = :studentId)
              AND (:batchId IS NULL OR f.enrollment.batch.id = :batchId)
              AND (:overdueBefore IS NULL
                   OR (f.active = true AND f.dueDate < :overdueBefore AND f.balanceAmount > 0))
              AND (:search IS NULL
                   OR LOWER(f.enrollment.student.firstName) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(f.enrollment.student.lastName) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(CONCAT(f.enrollment.student.firstName, ' ', COALESCE(f.enrollment.student.lastName, ''))) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(f.enrollment.student.email) LIKE LOWER(CONCAT('%', :search, '%')))
            """)
    Page<FeeAccount> search(
            @Param("organizationId") Long organizationId,
            @Param("status") FeeStatus status,
            @Param("studentId") Long studentId,
            @Param("batchId") Long batchId,
            @Param("overdueBefore") LocalDate overdueBefore,
            @Param("search") String search,
            Pageable pageable);

    /** Active accounts with an outstanding balance due on the given date. */
    @EntityGraph(attributePaths = {"organization", "enrollment", "enrollment.student", "enrollment.batch"})
    @Query("""
            SELECT f FROM FeeAccount f
            WHERE f.active = true
              AND f.balanceAmount > 0
              AND f.dueDate = :dueDate
              AND (f.lastReminderOn IS NULL OR f.lastReminderOn < :today)
            """)
    List<FeeAccount> findOutstandingDueOn(@Param("dueDate") LocalDate dueDate, @Param("today") LocalDate today);

    /**
     * Single row: [count, total, discount, payable, paid, balance] of active
     * accounts; null organizationId means all organizations.
     */
    @Query("""
            SELECT COUNT(f),
                   COALESCE(SUM(f.totalAmount), 0),
                   COALESCE(SUM(f.discountAmount), 0),
                   COALESCE(SUM(f.payableAmount), 0),
                   COALESCE(SUM(f.amountPaid), 0),
                   COALESCE(SUM(f.balanceAmount), 0)
            FROM FeeAccount f
            WHERE f.active = true
              AND (:organizationId IS NULL OR f.organization.id = :organizationId)
            """)
    List<Object[]> totals(@Param("organizationId") Long organizationId);

    /** Rows of [status, count]. */
    @Query("""
            SELECT f.status, COUNT(f) FROM FeeAccount f
            WHERE (:organizationId IS NULL OR f.organization.id = :organizationId)
            GROUP BY f.status
            """)
    List<Object[]> countByStatus(@Param("organizationId") Long organizationId);

    /** Single row: [count, outstanding balance] of overdue accounts. */
    @Query("""
            SELECT COUNT(f), COALESCE(SUM(f.balanceAmount), 0) FROM FeeAccount f
            WHERE f.active = true AND f.balanceAmount > 0 AND f.dueDate < :today
              AND (:organizationId IS NULL OR f.organization.id = :organizationId)
            """)
    List<Object[]> overdueTotals(@Param("organizationId") Long organizationId, @Param("today") LocalDate today);
}
