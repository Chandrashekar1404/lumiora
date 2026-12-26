package com.lumiora.lead.service;

import com.lumiora.dto.response.PageResponse;
import com.lumiora.lead.dto.LeadAssignRequest;
import com.lumiora.lead.dto.LeadCreateRequest;
import com.lumiora.lead.dto.LeadFilter;
import com.lumiora.lead.dto.LeadResponse;
import com.lumiora.lead.dto.LeadStatsResponse;
import com.lumiora.lead.dto.LeadUpdateRequest;
import com.lumiora.lead.entity.Lead;

import org.springframework.data.domain.Pageable;


public interface LeadService {

    LeadResponse create(LeadCreateRequest request);

    /** Counselors only ever get their own leads, whatever the filter says. */
    PageResponse<LeadResponse> search(LeadFilter filter, Pageable pageable);

    LeadResponse get(Long id);

    LeadResponse update(Long id, LeadUpdateRequest request);

    /** Assigns all the leads or, if one of them cannot be, none. Returns how many changed counselor. */
    int assign(LeadAssignRequest request);

    void deactivate(Long id);

    LeadStatsResponse stats(Long organizationId, Long counselorId);

    /** Loads a lead the caller may manage (counselors: only their own). */
    Lead requireManageable(Long id);
}
