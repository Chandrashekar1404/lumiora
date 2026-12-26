package com.lumiora.integration;

import com.lumiora.activity.entity.ActivityDay;
import com.lumiora.activity.repository.ActivityDayRepository;
import com.lumiora.activity.service.ActivityService;
import com.lumiora.entity.auth.User;
import com.lumiora.organization.entity.Organization;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ActivityIntegrationTest extends IntegrationTestBase {

    private static final LocalDateTime TEN = LocalDate.of(2026, 12, 1).atTime(10, 0);

    @Autowired
    private ActivityService activityService;
    @Autowired
    private ActivityDayRepository activityDayRepository;

    @Test
    void eachMinuteCountsOnce() {
        User counselor = user("COUNSELOR", organization());

        IntStream.range(0, 5).forEach(minute -> activityService.recordMinute(counselor.getId(), TEN.plusMinutes(minute)));

        assertThat(daysOf(counselor)).singleElement().satisfies(day -> {
            assertThat(day.getActiveMinutes()).isEqualTo(5);
            assertThat(day.getFirstAt()).isEqualTo(TEN);
            assertThat(day.getLastAt()).isEqualTo(TEN.plusMinutes(4));
        });
    }

    @Test
    void aSecondTabInTheSameMinuteAddsNothing() {
        User counselor = user("COUNSELOR", organization());

        for (int minute = 0; minute < 5; minute++) {
            activityService.recordMinute(counselor.getId(), TEN.plusMinutes(minute));
            activityService.recordMinute(counselor.getId(), TEN.plusMinutes(minute).plusSeconds(30));
        }

        assertThat(daysOf(counselor)).singleElement().extracting(ActivityDay::getActiveMinutes).isEqualTo(5);
    }

    @Test
    void aGapIsNotCounted() {
        User counselor = user("COUNSELOR", organization());

        activityService.recordMinute(counselor.getId(), TEN);
        activityService.recordMinute(counselor.getId(), TEN.plusHours(3));

        assertThat(daysOf(counselor)).singleElement().extracting(ActivityDay::getActiveMinutes).isEqualTo(2);
    }

    @Test
    void afterMidnightANewDayStarts() {
        User counselor = user("COUNSELOR", organization());
        LocalDateTime beforeMidnight = TEN.withHour(23).withMinute(59);

        activityService.recordMinute(counselor.getId(), beforeMidnight);
        activityService.recordMinute(counselor.getId(), beforeMidnight.plusMinutes(1));

        assertThat(daysOf(counselor)).extracting(ActivityDay::getActivityDate)
                .containsExactly(TEN.toLocalDate(), TEN.toLocalDate().plusDays(1));
        assertThat(daysOf(counselor)).extracting(ActivityDay::getActiveMinutes).containsExactly(1, 1);
    }

    /** Needs saved rows that other connections can see, so it cleans up after itself. */
    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void firstPingsAtOnceMakeOneRow() {
        Organization organization = organization();
        User counselor = user("COUNSELOR", organization);
        try {
            CompletableFuture.allOf(IntStream.range(0, 4)
                    .mapToObj(tab -> CompletableFuture.runAsync(() -> activityService.recordMinute(counselor.getId(), TEN)))
                    .toArray(CompletableFuture[]::new)).join();

            assertThat(daysOf(counselor)).singleElement().extracting(ActivityDay::getActiveMinutes).isEqualTo(1);
        } finally {
            activityDayRepository.deleteAll(daysOf(counselor));
            userRepository.delete(counselor);
            organizationRepository.delete(organization);
        }
    }

    @Test
    void aCounselorCanReport() throws Exception {
        User counselor = user("COUNSELOR", organization());

        postAs(login(counselor), "", "/api/activity/ping").andExpect(status().isNoContent());

        assertThat(daysOf(counselor)).singleElement().extracting(ActivityDay::getActivityDate).isEqualTo(LocalDate.now());
    }

    @ParameterizedTest
    @ValueSource(strings = {"ADMIN", "TEAM_LEADER", "TRAINER_QUALITY_MANAGER", "TRAINER", "STUDENT", "ACCOUNTANT"})
    void otherRolesAreRefused(String role) throws Exception {
        postAs(login(user(role, organization())), "", "/api/activity/ping").andExpect(status().isForbidden());
    }

    private List<ActivityDay> daysOf(User user) {
        return activityDayRepository.findAllByUser_IdAndActivityDateBetweenOrderByActivityDate(
                user.getId(), LocalDate.of(2026, 1, 1), LocalDate.now().plusDays(1));
    }
}
