package com.lumiora.leadconversion.dto;

import java.math.BigDecimal;

public record LeadConversionResponse(
        Long leadId,
        String leadStatus,
        Long studentId,
        String studentName,
        String studentEmail,
        Long batchId,
        String batchName,
        Long enrollmentId,
        String enrollmentStatus,
        Long feeAccountId,
        BigDecimal feePayable) {
}
