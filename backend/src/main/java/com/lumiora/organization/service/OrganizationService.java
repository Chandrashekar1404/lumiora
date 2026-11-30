package com.lumiora.organization.service;

import com.lumiora.dto.organization.OrganizationCreateRequest;
import com.lumiora.dto.organization.OrganizationResponse;
import com.lumiora.dto.organization.OrganizationUpdateRequest;

import java.util.List;

public interface OrganizationService {

    OrganizationResponse create(OrganizationCreateRequest request);

    List<OrganizationResponse> list(Boolean active);

    OrganizationResponse get(Long id);

    OrganizationResponse current();

    OrganizationResponse update(Long id, OrganizationUpdateRequest request);

    void setActive(Long id, boolean active);
}
