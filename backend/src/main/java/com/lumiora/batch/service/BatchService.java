package com.lumiora.batch.service;

import com.lumiora.batch.dto.BatchCreateRequest;
import com.lumiora.batch.dto.BatchResponse;
import com.lumiora.batch.dto.BatchUpdateRequest;
import com.lumiora.batch.entity.Batch;
import com.lumiora.batch.entity.BatchStatus;
import com.lumiora.dto.response.PageResponse;

import org.springframework.data.domain.Pageable;

public interface BatchService {

    BatchResponse create(BatchCreateRequest request);

    PageResponse<BatchResponse> search(
            Long organizationId, Long courseId, Long trainerId, BatchStatus status,
            Boolean active, String search, Pageable pageable);

    BatchResponse get(Long id);

    BatchResponse update(Long id, BatchUpdateRequest request);

    void setActive(Long id, boolean active);

    /**
     * Loads a batch the caller may work with: inside their organization, and
     * for TRAINERs only batches assigned to them. Otherwise 404.
     */
    Batch requireAccessibleBatch(Long batchId);
}
