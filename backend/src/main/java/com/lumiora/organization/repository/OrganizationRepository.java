package com.lumiora.organization.repository;

import com.lumiora.organization.entity.Organization;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface OrganizationRepository extends JpaRepository<Organization, Long> {

    boolean existsByName(String name);

    boolean existsByCode(String code);

    boolean existsByNameAndIdNot(String name, Long id);

    boolean existsByCodeAndIdNot(String code, Long id);

    Optional<Organization> findByCode(String code);

    List<Organization> findAllByOrderByNameAsc();

    List<Organization> findAllByActiveOrderByNameAsc(boolean active);
}
