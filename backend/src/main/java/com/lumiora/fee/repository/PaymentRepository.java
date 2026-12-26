package com.lumiora.fee.repository;

import com.lumiora.fee.entity.Payment;
import com.lumiora.fee.entity.PaymentMethod;
import com.lumiora.fee.entity.PaymentStatus;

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

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    @EntityGraph(attributePaths = {"organization", "feeAccount", "feeAccount.enrollment", "feeAccount.enrollment.student",
            "feeAccount.enrollment.batch", "feeAccount.enrollment.batch.course", "recordedBy"})
    List<Payment> findAll();

    @EntityGraph(attributePaths = {"organization", "feeAccount", "feeAccount.enrollment", "feeAccount.enrollment.student",
            "feeAccount.enrollment.batch", "feeAccount.enrollment.batch.course", "recordedBy"})
    Optional<Payment> findById(Long id);

    @EntityGraph(attributePaths = {"organization", "feeAccount", "feeAccount.enrollment", "feeAccount.enrollment.student",
            "feeAccount.enrollment.batch", "feeAccount.enrollment.batch.course"})
    List<Payment> findAllByOrganization_Id(Long organizationId);

    @EntityGraph(attributePaths = {"organization", "feeAccount", "feeAccount.enrollment", "feeAccount.enrollment.student",
            "feeAccount.enrollment.batch", "feeAccount.enrollment.batch.course"})
    Optional<Payment> findByIdAndOrganization_Id(Long id, Long organizationId);

    @EntityGraph(attributePaths = {"organization", "feeAccount", "feeAccount.enrollment", "feeAccount.enrollment.student",
            "feeAccount.enrollment.batch", "feeAccount.enrollment.batch.course", "recordedBy"})
    List<Payment> findAllByOrganization_IdAndFeeAccount_Id(Long organizationId, Long feeAccountId);

    @EntityGraph(attributePaths = {"organization", "feeAccount", "feeAccount.enrollment", "feeAccount.enrollment.student",
            "feeAccount.enrollment.batch", "feeAccount.enrollment.batch.course", "recordedBy"})
    List<Payment> findAllByFeeAccount_IdOrderByPaymentDateDesc(Long feeAccountId);

    @EntityGraph(attributePaths = {"organization", "feeAccount", "feeAccount.enrollment", "feeAccount.enrollment.student",
            "feeAccount.enrollment.batch", "feeAccount.enrollment.batch.course"})
    List<Payment> findAllByFeeAccount_Enrollment_Student_IdOrderByPaymentDateDesc(Long studentId);

    boolean existsByGatewayPaymentId(String gatewayPaymentId);

    Optional<Payment> findByGatewayPaymentId(String gatewayPaymentId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Payment p WHERE p.id = :id")
    Optional<Payment> findByIdForUpdate(@Param("id") Long id);

    @EntityGraph(attributePaths = {"organization", "feeAccount", "feeAccount.enrollment", "feeAccount.enrollment.student",
            "feeAccount.enrollment.batch", "feeAccount.enrollment.batch.course", "recordedBy"})
    @Query("""
            SELECT p FROM Payment p
            WHERE (:organizationId IS NULL OR p.organization.id = :organizationId)
              AND (:feeAccountId IS NULL OR p.feeAccount.id = :feeAccountId)
              AND (:studentId IS NULL OR p.feeAccount.enrollment.student.id = :studentId)
              AND (:method IS NULL OR p.paymentMethod = :method)
              AND (:status IS NULL OR p.status = :status)
              AND (:fromDate IS NULL OR p.paymentDate >= :fromDate)
              AND (:toDate IS NULL OR p.paymentDate <= :toDate)
              AND (:search IS NULL
                   OR LOWER(p.feeAccount.enrollment.student.firstName) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(p.feeAccount.enrollment.student.lastName) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(CONCAT(p.feeAccount.enrollment.student.firstName, ' ', COALESCE(p.feeAccount.enrollment.student.lastName, ''))) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(p.feeAccount.enrollment.student.email) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(p.receiptNumber) LIKE LOWER(CONCAT('%', :search, '%')))
            """)
    Page<Payment> search(
            @Param("organizationId") Long organizationId,
            @Param("feeAccountId") Long feeAccountId,
            @Param("studentId") Long studentId,
            @Param("method") PaymentMethod method,
            @Param("status") PaymentStatus status,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            @Param("search") String search,
            Pageable pageable);

    /** Rows of [status, count, sum(amount)] in the date range. */
    @Query("""
            SELECT p.status, COUNT(p), COALESCE(SUM(p.amount), 0) FROM Payment p
            WHERE (:organizationId IS NULL OR p.organization.id = :organizationId)
              AND (:fromDate IS NULL OR p.paymentDate >= :fromDate)
              AND (:toDate IS NULL OR p.paymentDate <= :toDate)
            GROUP BY p.status
            """)
    List<Object[]> totalsByStatus(
            @Param("organizationId") Long organizationId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate);

    /** Rows of [method, count, sum(amount)] of successful payments in the range. */
    @Query("""
            SELECT p.paymentMethod, COUNT(p), COALESCE(SUM(p.amount), 0) FROM Payment p
            WHERE p.status = com.lumiora.fee.entity.PaymentStatus.SUCCESS
              AND (:organizationId IS NULL OR p.organization.id = :organizationId)
              AND (:fromDate IS NULL OR p.paymentDate >= :fromDate)
              AND (:toDate IS NULL OR p.paymentDate <= :toDate)
            GROUP BY p.paymentMethod
            """)
    List<Object[]> totalsByMethod(
            @Param("organizationId") Long organizationId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate);

    /** Rows of [year, month, sum(amount)] of successful payments since the given date. */
    @Query("""
            SELECT YEAR(p.paymentDate), MONTH(p.paymentDate), COALESCE(SUM(p.amount), 0) FROM Payment p
            WHERE p.status = com.lumiora.fee.entity.PaymentStatus.SUCCESS
              AND (:organizationId IS NULL OR p.organization.id = :organizationId)
              AND p.paymentDate >= :fromDate
            GROUP BY YEAR(p.paymentDate), MONTH(p.paymentDate)
            ORDER BY YEAR(p.paymentDate), MONTH(p.paymentDate)
            """)
    List<Object[]> monthlyCollections(
            @Param("organizationId") Long organizationId,
            @Param("fromDate") LocalDate fromDate);
}
