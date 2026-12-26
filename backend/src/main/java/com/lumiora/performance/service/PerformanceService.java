package com.lumiora.performance.service;

import com.lumiora.activity.repository.ActivityDayRepository;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.performance.dto.ActiveDay;
import com.lumiora.performance.dto.CounselorPerformance;
import com.lumiora.performance.dto.PerformancePeriod;
import com.lumiora.performance.dto.TrainerPerformance;
import com.lumiora.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Lists everyone active in the role, and those no longer active who worked in the period. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PerformanceService {

    private static final String COUNSELOR_NOT_FOUND = "Counselor not found";

    private final PerformanceQueries queries;
    private final ActivityDayRepository activityDayRepository;
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;

    public List<CounselorPerformance> counselors(Long organizationId, PerformancePeriod period) {
        Long scope = currentUserService.readScope(organizationId);
        Map<Long, Long> open = queries.openLeads(scope);
        Map<Long, Long> overdue = queries.overdueFollowUps(scope, LocalDate.now());
        Map<Long, Long> received = queries.leadsReceived(scope, period);
        Map<Long, Long> converted = queries.leadsConverted(scope, period);
        Map<Long, Long> lost = queries.leadsLost(scope, period);
        Map<Long, Long> minutes = queries.activeMinutes(scope, period);

        return queries.people(scope, RoleConstants.COUNSELOR).stream()
                .map(user -> {
                    Long id = user.getId();
                    long convertedLeads = converted.getOrDefault(id, 0L);
                    long lostLeads = lost.getOrDefault(id, 0L);
                    return new CounselorPerformance(
                            id, user.getFullName(), isActive(user),
                            open.getOrDefault(id, 0L), overdue.getOrDefault(id, 0L), received.getOrDefault(id, 0L),
                            convertedLeads, lostLeads, percentage(convertedLeads, convertedLeads + lostLeads),
                            minutes.getOrDefault(id, 0L));
                })
                .filter(counselor -> counselor.active() || counselor.hasWorkInPeriod())
                .toList();
    }

    public List<TrainerPerformance> trainers(Long organizationId, PerformancePeriod period) {
        Long scope = currentUserService.readScope(organizationId);
        LocalDate today = LocalDate.now();
        Map<Long, Long> batches = queries.runningBatches(scope, today);
        Map<Long, Long> students = queries.students(scope, today);
        Map<Long, Long> toGrade = queries.submissionsToGrade(scope);
        Map<Long, Long> classes = queries.classesRecorded(scope, period);
        Map<Long, BigDecimal> attendance = queries.attendancePercentages(scope, period);
        Map<Long, BigDecimal> results = queries.averageResults(scope, period);

        return queries.people(scope, RoleConstants.TRAINER).stream()
                .map(user -> {
                    Long id = user.getId();
                    return new TrainerPerformance(
                            id, user.getFullName(), isActive(user),
                            batches.getOrDefault(id, 0L), students.getOrDefault(id, 0L), toGrade.getOrDefault(id, 0L),
                            classes.getOrDefault(id, 0L), attendance.get(id), results.get(id));
                })
                .filter(trainer -> trainer.active() || trainer.hasWorkInPeriod())
                .toList();
    }

    /** A counselor may only ask for their own active time. */
    public List<ActiveDay> activeDays(Long counselorId, PerformancePeriod period) {
        User counselor = userRepository.findById(counselorId)
                .filter(user -> RoleConstants.COUNSELOR.equals(user.getRole().getName()))
                .orElseThrow(() -> new ResourceNotFoundException(COUNSELOR_NOT_FOUND));
        currentUserService.assertInScope(counselor.getOrganization(), COUNSELOR_NOT_FOUND);
        if (currentUserService.hasRole(RoleConstants.COUNSELOR)
                && !counselorId.equals(currentUserService.getCurrentUserId())) {
            throw new ResourceNotFoundException(COUNSELOR_NOT_FOUND);
        }
        return activityDayRepository
                .findAllByUser_IdAndActivityDateBetweenOrderByActivityDate(counselorId, period.from(), period.to())
                .stream().map(ActiveDay::from).toList();
    }

    private static boolean isActive(User user) {
        return user.getStatus() == UserStatus.ACTIVE;
    }

    private static BigDecimal percentage(long part, long total) {
        return total == 0
                ? null
                : BigDecimal.valueOf(part * 100).divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP);
    }
}
