package com.lumiora.performance.dto;

import com.lumiora.activity.entity.ActivityDay;

import java.time.LocalDate;
import java.time.LocalDateTime;

/** Days without activity are left out. */
public record ActiveDay(LocalDate date, int minutes, LocalDateTime firstAt, LocalDateTime lastAt) {

    public static ActiveDay from(ActivityDay day) {
        return new ActiveDay(day.getActivityDate(), day.getActiveMinutes(), day.getFirstAt(), day.getLastAt());
    }
}
