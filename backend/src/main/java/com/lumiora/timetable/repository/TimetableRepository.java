package com.lumiora.timetable.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.lumiora.timetable.entity.TimetableEntry;

public interface TimetableRepository
        extends JpaRepository<TimetableEntry, Long> {

    @EntityGraph(attributePaths = {
            "organization",
            "batch",
            "batch.course",
            "batch.trainer"
    })
    List<TimetableEntry> findAll();

    @EntityGraph(attributePaths = {
            "organization",
            "batch",
            "batch.course",
            "batch.trainer"
    })
    Optional<TimetableEntry> findById(Long id);

    @EntityGraph(attributePaths = {
            "organization",
            "batch",
            "batch.course",
            "batch.trainer"
    })
    List<TimetableEntry> findAllByOrganization_Id(
            Long organizationId
    );

    @EntityGraph(attributePaths = {
            "organization",
            "batch",
            "batch.course",
            "batch.trainer"
    })
    Optional<TimetableEntry> findByIdAndOrganization_Id(
            Long id,
            Long organizationId
    );

    @EntityGraph(attributePaths = {
            "organization",
            "batch",
            "batch.course",
            "batch.trainer"
    })
    List<TimetableEntry> findAllByOrganization_IdAndBatch_Id(
            Long organizationId,
            Long batchId
    );

    @EntityGraph(attributePaths = {
            "organization",
            "batch",
            "batch.course",
            "batch.trainer"
    })
    List<TimetableEntry> findAllByOrganization_IdAndBatch_Trainer_IdAndActiveTrue(
            Long organizationId,
            Long trainerId
    );

    @EntityGraph(attributePaths = {
            "organization",
            "batch",
            "batch.course",
            "batch.trainer"
    })
    List<TimetableEntry> findAllByOrganization_IdAndBatch_IdInAndActiveTrue(
            Long organizationId,
            Collection<Long> batchIds
    );

    /** The trainer's classes in other batches that meet at the same time as a class of this batch. */
    @Query("""
            SELECT theirs FROM TimetableEntry theirs JOIN FETCH theirs.batch other, TimetableEntry own JOIN own.batch batch
            WHERE batch.id = :batchId
              AND other.id <> batch.id
              AND other.trainer.id = :trainerId
              AND own.active = true AND theirs.active = true AND other.active = true
              AND other.status NOT IN (com.lumiora.batch.entity.BatchStatus.COMPLETED,
                                       com.lumiora.batch.entity.BatchStatus.CANCELLED)
              AND theirs.dayOfWeek = own.dayOfWeek
              AND theirs.startTime < own.endTime AND own.startTime < theirs.endTime
              AND other.startDate <= batch.endDate AND batch.startDate <= other.endDate
            """)
    List<TimetableEntry> findClashes(@Param("batchId") Long batchId, @Param("trainerId") Long trainerId, Limit limit);
}