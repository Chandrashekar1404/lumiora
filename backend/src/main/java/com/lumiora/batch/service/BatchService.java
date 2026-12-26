package com.lumiora.batch.service;

import com.lumiora.batch.dto.BatchCreateRequest;
import com.lumiora.batch.dto.BatchFilter;
import com.lumiora.batch.dto.BatchResponse;
import com.lumiora.batch.dto.BatchUpdateRequest;
import com.lumiora.batch.entity.Batch;
import com.lumiora.dto.response.PageResponse;

import org.springframework.data.domain.Pageable;

public interface BatchService {

    BatchResponse create(BatchCreateRequest request);

    PageResponse<BatchResponse> search(BatchFilter filter, Pageable pageable);

    BatchResponse get(Long id);

    BatchResponse update(Long id, BatchUpdateRequest request);

    /** Gives a batch that is not over to a trainer who is free at its class times; null takes the trainer away. */
    BatchResponse assignTrainer(Long id, Long trainerId);

    void setActive(Long id, boolean active);

    /**
     * Loads a batch the caller may work with: inside their organization, and
     * for TRAINERs only batches assigned to them. Otherwise 404.
     */
    Batch requireAccessibleBatch(Long batchId);
}
