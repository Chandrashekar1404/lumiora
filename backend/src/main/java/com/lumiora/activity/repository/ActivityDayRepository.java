package com.lumiora.activity.repository;

import com.lumiora.activity.entity.ActivityDay;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public interface ActivityDayRepository extends JpaRepository<ActivityDay, Long> {

    /**
     * Counts one more minute, unless the last one was counted after {@code countedBefore}.
     * One statement, so requests arriving together cannot count twice. MySQL assigns from
     * left to right: active_minutes must come first, while last_at still has its old value.
     */
    @Modifying(clearAutomatically = true)
    @Query(value = """
            INSERT INTO activity_days (user_id, activity_date, active_minutes, first_at, last_at)
            VALUES (:userId, :date, 1, :now, :now)
            ON DUPLICATE KEY UPDATE
                active_minutes = IF(last_at <= :countedBefore, active_minutes + 1, active_minutes),
                last_at = IF(last_at <= :countedBefore, :now, last_at)
            """, nativeQuery = true)
    void record(
            @Param("userId") Long userId,
            @Param("date") LocalDate date,
            @Param("now") LocalDateTime now,
            @Param("countedBefore") LocalDateTime countedBefore);

    List<ActivityDay> findAllByUser_IdAndActivityDateBetweenOrderByActivityDate(Long userId, LocalDate from, LocalDate to);
}
