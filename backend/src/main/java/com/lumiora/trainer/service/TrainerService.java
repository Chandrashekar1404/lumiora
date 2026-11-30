package com.lumiora.trainer.service;

import com.lumiora.attendance.dto.AttendanceResponse;
import com.lumiora.batch.dto.BatchResponse;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.trainer.dto.TrainerResponse;
import com.lumiora.trainer.dto.TrainerUpdateRequest;

import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.List;

public interface TrainerService {

    PageResponse<TrainerResponse> search(Long organizationId, UserStatus status, String search, Pageable pageable);

    TrainerResponse me();

    TrainerResponse get(Long id);

    TrainerResponse update(Long id, TrainerUpdateRequest request);

    List<BatchResponse> batches(Long id);

    PageResponse<AttendanceResponse> attendance(Long id, LocalDate from, LocalDate to, Pageable pageable);
}
