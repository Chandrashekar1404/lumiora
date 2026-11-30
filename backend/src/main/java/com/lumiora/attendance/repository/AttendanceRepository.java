package com.lumiora.attendance.repository;

import com.lumiora.attendance.entity.Attendance;
import com.lumiora.attendance.entity.AttendanceStatus;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AttendanceRepository extends JpaRepository<Attendance, Long> {

    @EntityGraph(attributePaths = {"organization", "batch", "student", "markedBy"})
    List<Attendance> findAll();

    @EntityGraph(attributePaths = {"organization", "batch", "student", "markedBy"})
    Optional<Attendance> findById(Long id);

    @EntityGraph(attributePaths = {"organization", "batch", "student"})
    List<Attendance> findAllByOrganization_Id(Long organizationId);

    @EntityGraph(attributePaths = {"organization", "batch", "student"})
    Optional<Attendance> findByIdAndOrganization_Id(Long id, Long organizationId);

    boolean existsByStudent_IdAndBatch_IdAndAttendanceDate(Long studentId, Long batchId, LocalDate attendanceDate);

    @EntityGraph(attributePaths = {"organization", "batch", "student"})
    List<Attendance> findAllByOrganization_IdAndBatch_Id(Long organizationId, Long batchId);

    @EntityGraph(attributePaths = {"organization", "batch", "student"})
    List<Attendance> findAllByOrganization_IdAndAttendanceDate(Long organizationId, LocalDate attendanceDate);

    @EntityGraph(attributePaths = {"organization", "batch", "student"})
    List<Attendance> findAllByOrganization_IdAndStudent_Id(Long organizationId, Long studentId);

    @EntityGraph(attributePaths = {"organization", "batch", "student"})
    List<Attendance> findAllByOrganization_IdAndBatch_Trainer_Id(Long organizationId, Long trainerId);

    @EntityGraph(attributePaths = {"student"})
    List<Attendance> findAllByBatch_IdAndAttendanceDate(Long batchId, LocalDate attendanceDate);

    long countByOrganization_IdAndAttendanceDate(Long organizationId, LocalDate attendanceDate);

    long countByOrganization_IdAndAttendanceDateAndStatus(
            Long organizationId, LocalDate attendanceDate, AttendanceStatus status);

    long countByAttendanceDate(LocalDate attendanceDate);

    long countByAttendanceDateAndStatus(LocalDate attendanceDate, AttendanceStatus status);

    @EntityGraph(attributePaths = {"organization", "batch", "student", "markedBy"})
    @Query("""
            SELECT a FROM Attendance a
            WHERE (:organizationId IS NULL OR a.organization.id = :organizationId)
              AND (:batchId IS NULL OR a.batch.id = :batchId)
              AND (:studentId IS NULL OR a.student.id = :studentId)
              AND (:trainerId IS NULL OR a.batch.trainer.id = :trainerId)
              AND (:status IS NULL OR a.status = :status)
              AND (:fromDate IS NULL OR a.attendanceDate >= :fromDate)
              AND (:toDate IS NULL OR a.attendanceDate <= :toDate)
            """)
    Page<Attendance> search(
            @Param("organizationId") Long organizationId,
            @Param("batchId") Long batchId,
            @Param("studentId") Long studentId,
            @Param("trainerId") Long trainerId,
            @Param("status") AttendanceStatus status,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            Pageable pageable);

    /** Rows of [status, count] matching the filters. */
    @Query("""
            SELECT a.status, COUNT(a) FROM Attendance a
            WHERE (:organizationId IS NULL OR a.organization.id = :organizationId)
              AND (:batchId IS NULL OR a.batch.id = :batchId)
              AND (:studentId IS NULL OR a.student.id = :studentId)
              AND (:fromDate IS NULL OR a.attendanceDate >= :fromDate)
              AND (:toDate IS NULL OR a.attendanceDate <= :toDate)
            GROUP BY a.status
            """)
    List<Object[]> countByStatus(
            @Param("organizationId") Long organizationId,
            @Param("batchId") Long batchId,
            @Param("studentId") Long studentId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate);
}
