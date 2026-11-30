package com.lumiora.enrollment.repository;

import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.enrollment.entity.EnrollmentStatus;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface EnrollmentRepository extends JpaRepository<Enrollment, Long> {

    @EntityGraph(attributePaths = {"organization", "batch", "batch.course", "student"})
    List<Enrollment> findAll();

    @EntityGraph(attributePaths = {"organization", "batch", "batch.course", "student"})
    Optional<Enrollment> findById(Long id);

    @EntityGraph(attributePaths = {"organization", "batch", "batch.course", "student"})
    List<Enrollment> findAllByOrganization_Id(Long organizationId);

    @EntityGraph(attributePaths = {"organization", "batch", "batch.course", "student"})
    Optional<Enrollment> findByIdAndOrganization_Id(Long id, Long organizationId);

    boolean existsByStudent_IdAndBatch_Id(Long studentId, Long batchId);

    boolean existsByStudent_IdAndBatch_IdAndStatus(Long studentId, Long batchId, EnrollmentStatus status);

    Optional<Enrollment> findByStudent_IdAndBatch_Id(Long studentId, Long batchId);

    long countByBatch_IdAndStatus(Long batchId, EnrollmentStatus status);

    long countByOrganization_IdAndStatus(Long organizationId, EnrollmentStatus status);

    long countByStatus(EnrollmentStatus status);

    long countByStudent_IdAndStatus(Long studentId, EnrollmentStatus status);

    @EntityGraph(attributePaths = {"organization", "batch", "batch.course", "student"})
    List<Enrollment> findAllByOrganization_IdAndStudent_Id(Long organizationId, Long studentId);

    @EntityGraph(attributePaths = {"organization", "batch", "batch.course", "student"})
    List<Enrollment> findAllByStudent_IdOrderByEnrollmentDateDesc(Long studentId);

    @EntityGraph(attributePaths = {"student"})
    List<Enrollment> findAllByBatch_IdAndStatus(Long batchId, EnrollmentStatus status);

    /** Rows of [batchId, count] for the given batches. */
    @Query("""
            SELECT e.batch.id, COUNT(e) FROM Enrollment e
            WHERE e.batch.id IN :batchIds AND e.status = :status
            GROUP BY e.batch.id
            """)
    List<Object[]> countByBatchIdsAndStatus(
            @Param("batchIds") Collection<Long> batchIds,
            @Param("status") EnrollmentStatus status);

    @EntityGraph(attributePaths = {"organization", "batch", "batch.course", "student"})
    @Query("""
            SELECT e FROM Enrollment e
            WHERE (:organizationId IS NULL OR e.organization.id = :organizationId)
              AND (:batchId IS NULL OR e.batch.id = :batchId)
              AND (:studentId IS NULL OR e.student.id = :studentId)
              AND (:status IS NULL OR e.status = :status)
            """)
    Page<Enrollment> search(
            @Param("organizationId") Long organizationId,
            @Param("batchId") Long batchId,
            @Param("studentId") Long studentId,
            @Param("status") EnrollmentStatus status,
            Pageable pageable);
}
