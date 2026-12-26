package com.lumiora.batch.repository;

import com.lumiora.batch.entity.Batch;
import com.lumiora.batch.entity.BatchStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface BatchRepository extends JpaRepository<Batch, Long> {

    @EntityGraph(attributePaths = {"organization", "course", "trainer"})
    List<Batch> findAll();

    @EntityGraph(attributePaths = {"organization", "course", "trainer"})
    Optional<Batch> findById(Long id);

    @EntityGraph(attributePaths = {"organization", "course", "trainer"})
    List<Batch> findAllByOrganization_Id(Long organizationId);

    @EntityGraph(attributePaths = {"organization", "course", "trainer"})
    Optional<Batch> findByIdAndOrganization_Id(Long id, Long organizationId);

    @EntityGraph(attributePaths = {"organization", "course", "trainer"})
    List<Batch> findAllByTrainer_Id(Long trainerId);

    @EntityGraph(attributePaths = {"organization", "course", "trainer"})
    List<Batch> findAllByOrganization_IdAndTrainer_Id(Long organizationId, Long trainerId);

    boolean existsByCodeAndOrganization_Id(String code, Long organizationId);

    boolean existsByCodeAndOrganization_IdAndIdNot(String code, Long organizationId, Long id);

    long countByOrganization_IdAndActiveTrue(Long organizationId);

    long countByActiveTrue();

    long countByOrganization_IdAndStatusAndActiveTrue(Long organizationId, BatchStatus status);

    long countByStatusAndActiveTrue(BatchStatus status);

    long countByTrainer_IdAndActiveTrue(Long trainerId);

    /** Locks the batch row so concurrent enrollments cannot exceed capacity. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM Batch b WHERE b.id = :id")
    Optional<Batch> findByIdForUpdate(@Param("id") Long id);

    @EntityGraph(attributePaths = {"organization", "course", "trainer"})
    @Query("""
            SELECT b FROM Batch b
            WHERE (:organizationId IS NULL OR b.organization.id = :organizationId)
              AND (:courseId IS NULL OR b.course.id = :courseId)
              AND (:trainerId IS NULL OR b.trainer.id = :trainerId)
              AND (:unassigned = false
                   OR (b.trainer IS NULL AND b.active = true
                       AND b.status <> com.lumiora.batch.entity.BatchStatus.COMPLETED
                       AND b.status <> com.lumiora.batch.entity.BatchStatus.CANCELLED))
              AND (:status IS NULL OR b.status = :status)
              AND (:active IS NULL OR b.active = :active)
              AND (:search IS NULL
                   OR LOWER(b.name) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(b.code) LIKE LOWER(CONCAT('%', :search, '%')))
            """)
    Page<Batch> search(
            @Param("organizationId") Long organizationId,
            @Param("courseId") Long courseId,
            @Param("trainerId") Long trainerId,
            @Param("unassigned") boolean unassigned,
            @Param("status") BatchStatus status,
            @Param("active") Boolean active,
            @Param("search") String search,
            Pageable pageable);
}
