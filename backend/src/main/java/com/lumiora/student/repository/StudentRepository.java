package com.lumiora.student.repository;

import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

/** Read queries over STUDENT users. */
public interface StudentRepository extends Repository<User, Long> {

    @EntityGraph(attributePaths = {"role", "organization"})
    @Query("""
            SELECT u FROM User u
            WHERE u.role.name = 'STUDENT'
              AND (:organizationId IS NULL OR u.organization.id = :organizationId)
              AND (:status IS NULL OR u.status = :status)
              AND (:batchId IS NULL OR EXISTS (
                    SELECT 1 FROM Enrollment e
                    WHERE e.student = u AND e.batch.id = :batchId
                      AND e.status = com.lumiora.enrollment.entity.EnrollmentStatus.ENROLLED))
              AND (:search IS NULL
                   OR LOWER(u.firstName) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(u.lastName) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(CONCAT(u.firstName, ' ', COALESCE(u.lastName, ''))) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(u.email) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR u.phone LIKE CONCAT('%', :search, '%'))
            """)
    Page<User> search(
            @Param("organizationId") Long organizationId,
            @Param("status") UserStatus status,
            @Param("batchId") Long batchId,
            @Param("search") String search,
            Pageable pageable);
}
