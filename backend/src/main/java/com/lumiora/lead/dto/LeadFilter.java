package com.lumiora.lead.dto;

import com.lumiora.lead.entity.LeadSource;
import com.lumiora.lead.entity.LeadStatus;

import lombok.Builder;

import java.time.LocalDate;

/**
 * What to list; empty fields do not narrow the result. {@code followUpBy} keeps open leads due by that day,
 * {@code unassigned} open leads without a counselor.
 */
@Builder
public record LeadFilter(
        Long organizationId,
        Long counselorId,
        boolean unassigned,
        LeadStatus status,
        LeadSource source,
        Long courseId,
        LocalDate followUpBy,
        String search) {
}
