package com.lumiora.activity.service;

import com.lumiora.activity.repository.ActivityDayRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class ActivityService {

    /** The web app reports once a minute; a little less allows for a report that arrives early. */
    private static final Duration SMALLEST_GAP = Duration.ofSeconds(55);

    private final ActivityDayRepository activityDayRepository;

    /** Counts the minute the person was active in, at most once however many tabs report it. */
    @Transactional
    public void recordMinute(Long userId, LocalDateTime now) {
        activityDayRepository.record(userId, now.toLocalDate(), now, now.minus(SMALLEST_GAP));
    }
}
