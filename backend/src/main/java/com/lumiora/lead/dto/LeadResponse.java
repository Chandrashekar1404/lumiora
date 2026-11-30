package com.lumiora.lead.dto;

import com.lumiora.lead.entity.Lead;
import com.lumiora.lead.entity.LeadSource;
import com.lumiora.lead.entity.LeadStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record LeadResponse(
        Long id,
        String firstName,
        String lastName,
        String email,
        String phone,
        String notes,
        LocalDate followUpDate,
        boolean followUpDue,
        LeadStatus status,
        LeadSource source,
        boolean active,
        Long organizationId,
        Long courseId,
        String courseName,
        Long counselorId,
        String counselorName,
        Long convertedStudentId,
        LocalDateTime convertedAt,
        String lostReason,
        LocalDateTime createdAt) {

    public static LeadResponse from(Lead lead) {
        boolean open = lead.getStatus() != LeadStatus.CONVERTED && lead.getStatus() != LeadStatus.LOST;
        return new LeadResponse(
                lead.getId(),
                lead.getFirstName(),
                lead.getLastName(),
                lead.getEmail(),
                lead.getPhone(),
                lead.getNotes(),
                lead.getFollowUpDate(),
                open && lead.getFollowUpDate() != null && !lead.getFollowUpDate().isAfter(LocalDate.now()),
                lead.getStatus(),
                lead.getSource(),
                lead.isActive(),
                lead.getOrganization() != null ? lead.getOrganization().getId() : null,
                lead.getInterestedCourse() != null ? lead.getInterestedCourse().getId() : null,
                lead.getInterestedCourse() != null ? lead.getInterestedCourse().getName() : null,
                lead.getCounselor() != null ? lead.getCounselor().getId() : null,
                lead.getCounselor() != null ? lead.getCounselor().getFullName() : null,
                lead.getConvertedStudent() != null ? lead.getConvertedStudent().getId() : null,
                lead.getConvertedAt(),
                lead.getLostReason(),
                lead.getCreatedAt());
    }
}
