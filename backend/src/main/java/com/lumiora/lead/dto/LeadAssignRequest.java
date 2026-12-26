package com.lumiora.lead.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.Set;

/** Gives the leads to a counselor, or takes them from theirs when {@code counselorId} is null. */
public record LeadAssignRequest(
        @NotEmpty(message = "Choose at least one lead")
        @Size(max = 100, message = "Choose at most 100 leads")
        Set<@NotNull Long> leadIds,
        Long counselorId) {
}
