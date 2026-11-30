package com.lumiora.certificate.dto;

import com.lumiora.certificate.entity.Certificate;
import com.lumiora.certificate.entity.CertificateStatus;

import java.time.LocalDate;

/**
 * Public certificate verification result. Deliberately omits contact
 * details and internal identifiers.
 */
public record CertificateVerificationResponse(
        String certificateNumber,
        boolean valid,
        CertificateStatus status,
        String studentName,
        String courseName,
        String batchName,
        String organizationName,
        LocalDate issueDate,
        String achievement) {

    public static CertificateVerificationResponse from(Certificate certificate) {
        boolean valid = certificate.isActive() && certificate.getStatus() == CertificateStatus.ISSUED;
        return new CertificateVerificationResponse(
                certificate.getCertificateNumber(),
                valid,
                certificate.getStatus(),
                certificate.getStudent().getFullName(),
                certificate.getCourse() != null ? certificate.getCourse().getName() : null,
                certificate.getBatch() != null ? certificate.getBatch().getName() : null,
                certificate.getOrganization() != null ? certificate.getOrganization().getName() : null,
                certificate.getIssueDate(),
                certificate.getAchievement());
    }
}
