package com.lumiora.unit;

import com.lumiora.attendance.dto.AttendanceSummaryResponse;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class AttendanceSummaryTest {

    @Test
    void countsLateAsAttendedAndHalfDayAsHalf() {
        // 6 present + 1 late + 0.5 (half day) out of 10 sessions = 75%
        AttendanceSummaryResponse summary = AttendanceSummaryResponse.of(6, 2, 1, 1);
        assertThat(summary.totalSessions()).isEqualTo(10);
        assertThat(summary.attendancePercentage()).isEqualByComparingTo("75.00");
    }

    @Test
    void emptyHistoryIsZeroPercent() {
        assertThat(AttendanceSummaryResponse.of(0, 0, 0, 0).attendancePercentage()).isEqualByComparingTo("0");
    }
}
