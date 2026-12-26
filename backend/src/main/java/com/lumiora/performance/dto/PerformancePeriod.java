package com.lumiora.performance.dto;

import com.lumiora.exception.BadRequestException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

/** The days to measure, first and last included. */
public record PerformancePeriod(LocalDate from, LocalDate to) {

    private static final int MOST_DAYS = 366;

    public PerformancePeriod {
        if (to.isBefore(from)) {
            throw new BadRequestException("The last day cannot be before the first");
        }
        if (ChronoUnit.DAYS.between(from, to) >= MOST_DAYS) {
            throw new BadRequestException("Choose a period of at most " + MOST_DAYS + " days");
        }
    }

    public LocalDateTime start() {
        return from.atStartOfDay();
    }

    /** The first moment after the period. */
    public LocalDateTime end() {
        return to.plusDays(1).atStartOfDay();
    }
}
