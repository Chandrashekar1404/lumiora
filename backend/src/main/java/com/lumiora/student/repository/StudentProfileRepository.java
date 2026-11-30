package com.lumiora.student.repository;

import com.lumiora.student.entity.StudentProfile;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface StudentProfileRepository extends JpaRepository<StudentProfile, Long> {

    Optional<StudentProfile> findByUser_Id(Long userId);

    List<StudentProfile> findAllByUser_IdIn(Collection<Long> userIds);

    boolean existsByAdmissionNumberAndUser_Organization_IdAndUser_IdNot(
            String admissionNumber, Long organizationId, Long userId);
}
