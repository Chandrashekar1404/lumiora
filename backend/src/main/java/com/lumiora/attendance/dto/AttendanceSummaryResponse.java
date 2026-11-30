package com.lumiora.attendance.dto;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Attendance totals. The percentage counts PRESENT and LATE as attended and
 * HALF_DAY as half a day.
 */
public record AttendanceSummaryResponse(
        long totalSessions,
        long present,
        long absent,
        long late,
        long halfDay,
        BigDecimal attendancePercentage) {

    public static AttendanceSummaryResponse of(long present, long absent, long late, long halfDay) {
        long total = present + absent + late + halfDay;
        BigDecimal percentage = total == 0
                ? BigDecimal.ZERO
                : BigDecimal.valueOf(present + late)
                .add(BigDecimal.valueOf(halfDay).multiply(new BigDecimal("0.5")))
                .multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP);
        return new AttendanceSummaryResponse(total, present, absent, late, halfDay, percentage);
    }
}
