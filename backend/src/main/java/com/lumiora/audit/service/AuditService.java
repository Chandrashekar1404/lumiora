package com.lumiora.audit.service;

import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.entity.AuditLog;
import com.lumiora.audit.repository.AuditLogRepository;
import com.lumiora.security.AuthenticatedUser;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Writes audit records. Audit failures are logged and never break the
 * business operation that triggered them.
 */
@Service
public class AuditService {

    private static final Logger log = LoggerFactory.getLogger(AuditService.class);
    private static final int MAX_DETAILS_LENGTH = 2000;

    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public AuditLog record(
            Long actorUserId,
            String actorEmail,
            AuditAction action,
            String entityType,
            Long entityId,
            Long organizationId,
            String details) {

        AuditLog entry = new AuditLog(
                actorUserId,
                actorEmail,
                action,
                entityType,
                entityId,
                organizationId,
                truncate(details));
        return auditLogRepository.save(entry);
    }

    /**
     * Records an action performed by the currently authenticated user (or by
     * the system when there is none). Joins the caller's transaction so the
     * audit row is rolled back together with a failed operation.
     */
    @Transactional
    public void log(
            AuditAction action,
            String entityType,
            Long entityId,
            Long organizationId,
            String details) {

        try {
            Long actorId = null;
            String actorEmail = "system";
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication != null && authentication.getPrincipal() instanceof AuthenticatedUser user) {
                actorId = user.getId();
                actorEmail = user.getUsername();
            }
            record(actorId, actorEmail, action, entityType, entityId, organizationId, details);
        } catch (RuntimeException exception) {
            log.warn("Could not write audit log for {} {} {}: {}",
                    action, entityType, entityId, exception.getMessage());
        }
    }

    /**
     * Records an event in its own transaction so it survives a rollback of
     * the surrounding operation (used for failed logins).
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordIndependently(
            Long actorUserId,
            String actorEmail,
            AuditAction action,
            String entityType,
            Long entityId,
            Long organizationId,
            String details) {

        record(actorUserId, actorEmail, action, entityType, entityId, organizationId, details);
    }

    private String truncate(String details) {
        if (details == null || details.length() <= MAX_DETAILS_LENGTH) {
            return details;
        }
        return details.substring(0, MAX_DETAILS_LENGTH - 3) + "...";
    }
}
