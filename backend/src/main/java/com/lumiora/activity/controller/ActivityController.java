package com.lumiora.activity.controller;

import com.lumiora.activity.service.ActivityService;
import com.lumiora.common.security.CurrentUserService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;

@RestController
@RequestMapping("/api/activity")
@RequiredArgsConstructor
@Tag(name = "Activity", description = "Active time of counselors in the web app")
public class ActivityController {

    private final ActivityService activityService;
    private final CurrentUserService currentUserService;

    @PostMapping("/ping")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Reports that the counselor used the app within the last minute")
    public void ping() {
        activityService.recordMinute(currentUserService.getCurrentUserId(), LocalDateTime.now());
    }
}
