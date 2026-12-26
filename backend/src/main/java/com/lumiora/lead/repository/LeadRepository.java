package com.lumiora.lead.repository;

import com.lumiora.lead.entity.Lead;
import com.lumiora.lead.entity.LeadSource;
import com.lumiora.lead.entity.LeadStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface LeadRepository extends JpaRepository<Lead, Long> {

    @EntityGraph(attributePaths = {"organization", "interestedCourse", "counselor"})
    List<Lead> findAll();

    @EntityGraph(attributePaths = {"organization", "interestedCourse", "counselor", "convertedStudent"})
    Optional<Lead> findById(Long id);

    @EntityGraph(attributePaths = {"organization", "interestedCourse", "counselor"})
    List<Lead> findAllByOrganization_Id(Long organizationId);

    @EntityGraph(attributePaths = {"organization", "interestedCourse", "counselor"})
    Optional<Lead> findByIdAndOrganization_Id(Long id, Long organizationId);

    @EntityGraph(attributePaths = {"organization", "interestedCourse", "counselor"})
    List<Lead> findAllByOrganization_IdAndCounselor_Id(Long organizationId, Long counselorId);

    @EntityGraph(attributePaths = {"organization", "interestedCourse", "counselor"})
    Optional<Lead> findByIdAndOrganization_IdAndCounselor_Id(Long id, Long organizationId, Long counselorId);

    boolean existsByEmailAndOrganization_Id(String email, Long organizationId);

    boolean existsByPhoneAndOrganization_Id(String phone, Long organizationId);

    boolean existsByEmailAndOrganization_IdAndIdNot(String email, Long organizationId, Long id);

    boolean existsByPhoneAndOrganization_IdAndIdNot(String phone, Long organizationId, Long id);

    long countByCounselor_IdAndActiveTrue(Long counselorId);

    @EntityGraph(attributePaths = {"organization", "interestedCourse", "counselor", "convertedStudent"})
    @Query("""
            SELECT l FROM Lead l
            WHERE l.active = true
              AND (:organizationId IS NULL OR l.organization.id = :organizationId)
              AND (:counselorId IS NULL OR l.counselor.id = :counselorId)
              AND (:unassigned = false
                   OR (l.counselor IS NULL
                       AND l.status <> com.lumiora.lead.entity.LeadStatus.CONVERTED
                       AND l.status <> com.lumiora.lead.entity.LeadStatus.LOST))
              AND (:status IS NULL OR l.status = :status)
              AND (:source IS NULL OR l.source = :source)
              AND (:courseId IS NULL OR l.interestedCourse.id = :courseId)
              AND (:followUpBy IS NULL
                   OR (l.followUpDate <= :followUpBy
                       AND l.status <> com.lumiora.lead.entity.LeadStatus.CONVERTED
                       AND l.status <> com.lumiora.lead.entity.LeadStatus.LOST))
              AND (:search IS NULL
                   OR LOWER(l.firstName) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(l.lastName) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(CONCAT(l.firstName, ' ', COALESCE(l.lastName, ''))) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(l.email) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR l.phone LIKE CONCAT('%', :search, '%'))
            """)
    Page<Lead> search(
            @Param("organizationId") Long organizationId,
            @Param("counselorId") Long counselorId,
            @Param("unassigned") boolean unassigned,
            @Param("status") LeadStatus status,
            @Param("source") LeadSource source,
            @Param("courseId") Long courseId,
            @Param("followUpBy") LocalDate followUpBy,
            @Param("search") String search,
            Pageable pageable);

    /** Locks the rows, so a lead cannot be converted while it is being assigned. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT l FROM Lead l WHERE l.id IN :ids AND l.active = true ORDER BY l.id")
    List<Lead> findActiveForUpdate(@Param("ids") Collection<Long> ids);

    /** Rows of [status, count] of active leads. */
    @Query("""
            SELECT l.status, COUNT(l) FROM Lead l
            WHERE l.active = true
              AND (:organizationId IS NULL OR l.organization.id = :organizationId)
              AND (:counselorId IS NULL OR l.counselor.id = :counselorId)
            GROUP BY l.status
            """)
    List<Object[]> countByStatus(@Param("organizationId") Long organizationId, @Param("counselorId") Long counselorId);

    /** Rows of [source, count] of active leads. */
    @Query("""
            SELECT l.source, COUNT(l) FROM Lead l
            WHERE l.active = true
              AND (:organizationId IS NULL OR l.organization.id = :organizationId)
              AND (:counselorId IS NULL OR l.counselor.id = :counselorId)
            GROUP BY l.source
            """)
    List<Object[]> countBySource(@Param("organizationId") Long organizationId, @Param("counselorId") Long counselorId);

    @Query("""
            SELECT COUNT(l) FROM Lead l
            WHERE l.active = true
              AND (:organizationId IS NULL OR l.organization.id = :organizationId)
              AND (:counselorId IS NULL OR l.counselor.id = :counselorId)
              AND l.followUpDate <= :date
              AND l.status <> com.lumiora.lead.entity.LeadStatus.CONVERTED
              AND l.status <> com.lumiora.lead.entity.LeadStatus.LOST
            """)
    long countFollowUpsDue(
            @Param("organizationId") Long organizationId,
            @Param("counselorId") Long counselorId,
            @Param("date") LocalDate date);
}
