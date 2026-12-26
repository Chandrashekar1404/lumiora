package com.lumiora.batch.dto;

import com.lumiora.batch.entity.BatchStatus;

import lombok.Builder;

/** What to list; empty fields do not narrow the result. {@code unassigned} keeps batches that still need a trainer. */
@Builder
public record BatchFilter(
        Long organizationId,
        Long courseId,
        Long trainerId,
        boolean unassigned,
        BatchStatus status,
        Boolean active,
        String search) {
}
