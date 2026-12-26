package com.lumiora.batch.dto;

/** Gives the batch to a trainer, or takes it from theirs when {@code trainerId} is null. */
public record BatchTrainerRequest(Long trainerId) {
}
