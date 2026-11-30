package com.lumiora.fee.service;

import com.lumiora.entity.auth.User;
import com.lumiora.fee.entity.FeeAccount;
import com.lumiora.fee.repository.FeeAccountRepository;
import com.lumiora.notification.entity.NotificationType;
import com.lumiora.notification.service.NotificationPublisher;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

/**
 * Daily job: reminds students a few days before a fee is due and once the
 * day after it becomes overdue. Each account is reminded at most once a day.
 */
@Component
public class FeeReminderJob {

    private static final Logger log = LoggerFactory.getLogger(FeeReminderJob.class);

    private final FeeAccountRepository feeAccountRepository;
    private final NotificationPublisher notificationPublisher;
    private final int daysBefore;

    public FeeReminderJob(
            FeeAccountRepository feeAccountRepository,
            NotificationPublisher notificationPublisher,
            @Value("${lumiora.fees.reminder-days-before:3}") int daysBefore) {

        this.feeAccountRepository = feeAccountRepository;
        this.notificationPublisher = notificationPublisher;
        this.daysBefore = daysBefore;
    }

    @Scheduled(cron = "${lumiora.fees.reminder-cron:0 0 9 * * *}")
    @Transactional
    public void sendReminders() {
        LocalDate today = LocalDate.now();
        int upcoming = remind(feeAccountRepository.findOutstandingDueOn(today.plusDays(daysBefore), today), today, false);
        int overdue = remind(feeAccountRepository.findOutstandingDueOn(today.minusDays(1), today), today, true);
        if (upcoming + overdue > 0) {
            log.info("Sent {} upcoming and {} overdue fee reminders", upcoming, overdue);
        }
    }

    private int remind(List<FeeAccount> accounts, LocalDate today, boolean overdue) {
        for (FeeAccount fee : accounts) {
            User student = fee.getEnrollment().getStudent();
            String batch = fee.getEnrollment().getBatch().getName();
            String title = overdue ? "Fee payment overdue" : "Fee payment due soon";
            String message = overdue
                    ? "Your fee balance of " + fee.getBalanceAmount() + " for " + batch
                    + " was due on " + fee.getDueDate() + ". Please pay as soon as possible."
                    : "Your fee balance of " + fee.getBalanceAmount() + " for " + batch
                    + " is due on " + fee.getDueDate() + ".";
            notificationPublisher.notify(student, NotificationType.FEE, title, message, true);
            fee.setLastReminderOn(today);
        }
        return accounts.size();
    }
}
