package com.lumiora.notification.service;

import com.lumiora.batch.entity.Batch;
import com.lumiora.common.mail.EmailService;
import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.enrollment.entity.EnrollmentStatus;
import com.lumiora.enrollment.repository.EnrollmentRepository;
import com.lumiora.entity.auth.User;
import com.lumiora.notification.entity.Notification;
import com.lumiora.notification.entity.NotificationType;
import com.lumiora.notification.repository.NotificationRepository;
import com.lumiora.repository.UserRepository;
import com.lumiora.security.AuthenticatedUser;

import lombok.RequiredArgsConstructor;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Creates in-app notifications (and optionally an email) as a side effect of
 * business events such as enrollment, payments, grading or certificates.
 * Failures are logged and never break the triggering operation.
 */
@Component
@RequiredArgsConstructor
public class NotificationPublisher {

    private static final Logger log = LoggerFactory.getLogger(NotificationPublisher.class);

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final EmailService emailService;
    private final EnrollmentRepository enrollmentRepository;

    @Transactional
    public void notify(User recipient, NotificationType type, String title, String message, boolean alsoEmail) {
        if (recipient == null || recipient.getOrganization() == null) {
            return;
        }
        try {
            Notification notification = new Notification();
            notification.setTitle(truncate(title, 200));
            notification.setMessage(truncate(message, 2000));
            notification.setType(type);
            notification.setRead(false);
            notification.setActive(true);
            notification.setOrganization(recipient.getOrganization());
            notification.setRecipient(recipient);
            notification.setSender(currentSender());
            notificationRepository.save(notification);

            if (alsoEmail) {
                emailService.sendText(recipient.getEmail(), title,
                        "Hello " + recipient.getFirstName() + ",\n\n" + message + "\n\n- Lumiora");
            }
        } catch (RuntimeException exception) {
            log.warn("Could not create {} notification for user {}: {}",
                    type, recipient.getId(), exception.getMessage());
        }
    }

    /** Notifies every student currently enrolled in the batch. */
    @Transactional
    public void notifyBatch(Batch batch, NotificationType type, String title, String message, boolean alsoEmail) {
        if (batch == null) {
            return;
        }
        for (Enrollment enrollment : enrollmentRepository.findAllByBatch_IdAndStatus(batch.getId(), EnrollmentStatus.ENROLLED)) {
            notify(enrollment.getStudent(), type, title, message, alsoEmail);
        }
    }

    private User currentSender() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof AuthenticatedUser principal) {
            return userRepository.getReferenceById(principal.getId());
        }
        return null;
    }

    private static String truncate(String value, int max) {
        if (value == null) {
            return "";
        }
        return value.length() <= max ? value : value.substring(0, max - 3) + "...";
    }
}
