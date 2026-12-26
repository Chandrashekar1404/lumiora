
package com.lumiora.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.lumiora.entity.auth.User;

public interface UserRepository extends JpaRepository<User, Long> {

    boolean existsByEmail(String email);

    Optional<User> findByEmail(String email);

    @EntityGraph(attributePaths = {"role", "organization"})
    @Query("SELECT u FROM User u WHERE u.email = :email")
    Optional<User> findWithOrganizationByEmail(@Param("email") String email);

    boolean existsByPhone(String phone);

    boolean existsByPhoneAndIdNot(String phone, Long id);

    boolean existsByEmailAndIdNot(String email, Long id);

    long countByOrganization_IdAndRole_Name(Long organizationId, String roleName);

    long countByRole_Name(String roleName);

    /**
     * Filtered, paginated user search. Null filters are ignored; a null
     * organizationId means "all organizations" (SUPER_ADMIN only).
     */
    @EntityGraph(attributePaths = {"role", "organization"})
    @Query("""
            SELECT u FROM User u
            WHERE (:organizationId IS NULL OR u.organization.id = :organizationId)
              AND (:role IS NULL OR u.role.name = :role)
              AND (:status IS NULL OR u.status = :status)
              AND (:search IS NULL
                   OR LOWER(u.firstName) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(u.lastName) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(CONCAT(u.firstName, ' ', COALESCE(u.lastName, ''))) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(u.email) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR u.phone LIKE CONCAT('%', :search, '%'))
            """)
    Page<User> search(
            @Param("organizationId") Long organizationId,
            @Param("role") String role,
            @Param("status") com.lumiora.entity.auth.UserStatus status,
            @Param("search") String search,
            Pageable pageable);

    Optional<User> findByPhone(String phone);

    List<User> findAllByOrganization_Id(Long organizationId);

    Optional<User> findByIdAndOrganization_Id(
            Long id,
            Long organizationId
    );

    List<User> findAllByRole_Name(String roleName);

    List<User> findAllByOrganization_IdAndRole_Name(
            Long organizationId,
            String roleName
    );
}
