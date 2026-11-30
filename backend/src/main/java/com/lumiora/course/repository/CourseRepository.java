package com.lumiora.course.repository;

import com.lumiora.course.entity.Course;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CourseRepository extends JpaRepository<Course, Long> {

    List<Course> findAllByOrganization_Id(Long organizationId);

    Optional<Course> findByIdAndOrganization_Id(Long id, Long organizationId);

    boolean existsByCodeAndOrganization_Id(String code, Long organizationId);

    boolean existsByCodeAndOrganization_IdAndIdNot(String code, Long organizationId, Long id);

    long countByOrganization_Id(Long organizationId);

    long countByOrganization_IdAndActiveTrue(Long organizationId);

    long countByActiveTrue();

    @Query("""
            SELECT c FROM Course c
            WHERE (:organizationId IS NULL OR c.organization.id = :organizationId)
              AND (:active IS NULL OR c.active = :active)
              AND (:search IS NULL
                   OR LOWER(c.name) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(c.code) LIKE LOWER(CONCAT('%', :search, '%')))
            """)
    Page<Course> search(
            @Param("organizationId") Long organizationId,
            @Param("active") Boolean active,
            @Param("search") String search,
            Pageable pageable);
}
