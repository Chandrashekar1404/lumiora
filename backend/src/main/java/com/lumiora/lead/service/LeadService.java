package com.lumiora.lead.service;

import com.lumiora.dto.response.PageResponse;
import com.lumiora.lead.dto.LeadCreateRequest;
import com.lumiora.lead.dto.LeadResponse;
import com.lumiora.lead.dto.LeadStatsResponse;
import com.lumiora.lead.dto.LeadUpdateRequest;
import com.lumiora.lead.entity.Lead;
import com.lumiora.lead.entity.LeadSource;
import com.lumiora.lead.entity.LeadStatus;

import org.springframework.data.domain.Pageable;

import java.time.LocalDate;

public interface LeadService {

    LeadResponse create(LeadCreateRequest request);

    PageResponse<LeadResponse> search(
            Long organizationId, Long counselorId, LeadStatus status, LeadSource source, Long courseId,
            LocalDate followUpBy, String search, Pageable pageable);

    LeadResponse get(Long id);

    LeadResponse update(Long id, LeadUpdateRequest request);

    void deactivate(Long id);

    LeadStatsResponse stats(Long organizationId, Long counselorId);

    /** Loads a lead the caller may manage (counselors: only their own). */
    Lead requireManageable(Long id);
}
