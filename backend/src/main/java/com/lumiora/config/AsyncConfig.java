package com.lumiora.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Enables @Async (email delivery) and @Scheduled jobs (token cleanup,
 * fee reminders).
 */
@Configuration
@EnableAsync
@EnableScheduling
public class AsyncConfig {
}
