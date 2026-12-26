package com.lumiora.fee.service.impl;

import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.enrollment.entity.EnrollmentStatus;
import com.lumiora.enrollment.repository.EnrollmentRepository;
import com.lumiora.exception.BadRequestException;
import com.lumiora.exception.ConflictException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.fee.dto.FeeCreateRequest;
import com.lumiora.fee.dto.FeeResponse;
import com.lumiora.fee.dto.FeeUpdateRequest;
import com.lumiora.fee.dto.FinanceSummaryResponse;
import com.lumiora.fee.entity.FeeAccount;
import com.lumiora.fee.entity.FeeStatus;
import com.lumiora.fee.entity.PaymentStatus;
import com.lumiora.fee.repository.FeeAccountRepository;
import com.lumiora.fee.repository.PaymentRepository;
import com.lumiora.fee.service.FeeService;
import com.lumiora.notification.entity.NotificationType;
import com.lumiora.notification.service.NotificationPublisher;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional
public class FeeServiceImpl implements FeeService {

    private static final String ENTITY = "FeeAccount";

    private final FeeAccountRepository feeAccountRepository;
    private final PaymentRepository paymentRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final CurrentUserService currentUserService;
    private final AuditService auditService;
    private final NotificationPublisher notificationPublisher;

    @Override
    public FeeResponse create(FeeCreateRequest request) {
        Enrollment enrollment = enrollmentRepository.findById(request.getEnrollmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Enrollment not found with id: " + request.getEnrollmentId()));
        currentUserService.assertInScope(enrollment.getOrganization(),
                "Enrollment not found with id: " + request.getEnrollmentId());

        if (enrollment.getStatus() == EnrollmentStatus.CANCELLED || enrollment.getStatus() == EnrollmentStatus.DROPPED) {
            throw new BadRequestException("Cannot create fees for a cancelled or dropped enrollment");
        }
        // A cancelled fee may be charged again: createForEnrollment reopens it.
        if (feeAccountRepository.findByEnrollment_IdAndOrganization_Id(
                        enrollment.getId(), enrollment.getOrganization().getId())
                .filter(existing -> existing.getStatus() != FeeStatus.CANCELLED).isPresent()) {
            throw new ConflictException("A fee account already exists for this enrollment");
        }

        FeeAccount saved = createForEnrollment(
                enrollment, request.getTotalAmount(), request.getDiscountAmount(), request.getDueDate());
        return FeeResponse.from(saved);
    }

    @Override
    public FeeAccount createForEnrollment(
            Enrollment enrollment, BigDecimal totalAmount, BigDecimal discount, LocalDate dueDate) {

        BigDecimal discountAmount = discount != null ? discount : BigDecimal.ZERO;
        if (discountAmount.compareTo(totalAmount) > 0) {
            throw new BadRequestException("Discount cannot exceed total amount");
        }

        FeeAccount cancelled = feeAccountRepository
                .findByEnrollment_IdAndOrganization_Id(enrollment.getId(), enrollment.getOrganization().getId())
                .filter(existing -> existing.getStatus() == FeeStatus.CANCELLED)
                .orElse(null);

        FeeAccount fee;
        if (cancelled != null) {
            fee = cancelled;
            fee.reopen(totalAmount, discountAmount, dueDate);
        } else {
            fee = new FeeAccount();
            fee.setEnrollment(enrollment);
            fee.setOrganization(enrollment.getOrganization());
            fee.setTotalAmount(totalAmount);
            fee.setDiscountAmount(discountAmount);
            fee.setAmountPaid(BigDecimal.ZERO);
            fee.setDueDate(dueDate);
            fee.setStatus(FeeStatus.PENDING);
            fee.setActive(true);
            fee.recalculate();
        }

        FeeAccount saved = feeAccountRepository.save(fee);
        String change = cancelled != null ? "Fee account reopened" : "Fee account created";
        auditService.log(cancelled != null ? AuditAction.STATUS_CHANGE : AuditAction.CREATE, ENTITY, saved.getId(),
                enrollment.getOrganization().getId(), change + ": payable " + saved.getPayableAmount());
        notificationPublisher.notify(enrollment.getStudent(), NotificationType.FEE,
                change,
                "A fee of " + saved.getPayableAmount() + " has been set for batch "
                        + enrollment.getBatch().getName()
                        + (dueDate != null ? ", due on " + dueDate : "") + ".",
                false);
        return saved;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<FeeResponse> search(
            Long organizationId, FeeStatus status, Long studentId, Long batchId, boolean overdueOnly,
            String search, Pageable pageable) {

        Long scope = currentUserService.readScope(organizationId);
        LocalDate overdueBefore = overdueOnly ? LocalDate.now() : null;
        return PageResponse.of(
                feeAccountRepository.search(scope, status, studentId, batchId, overdueBefore, searchText(search), pageable),
                FeeResponse::from);
    }

    @Override
    @Transactional(readOnly = true)
    public FeeResponse get(Long id) {
        return FeeResponse.from(requireReadable(id));
    }

    @Override
    @Transactional(readOnly = true)
    public List<FeeResponse> listForStudent(Long studentId) {
        return feeAccountRepository.findAllByEnrollment_Student_IdOrderByDueDateAsc(studentId).stream()
                .map(FeeResponse::from)
                .toList();
    }

    @Override
    public FeeResponse update(Long id, FeeUpdateRequest request) {
        FeeAccount fee = feeAccountRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Fee account not found with id: " + id));
        currentUserService.assertInScope(fee.getOrganization(), "Fee account not found with id: " + id);

        if (fee.getStatus() == FeeStatus.CANCELLED) {
            throw new ConflictException("Cannot update a cancelled fee account");
        }
        if (request.totalAmount() != null) {
            fee.setTotalAmount(request.totalAmount());
        }
        if (request.discountAmount() != null) {
            fee.setDiscountAmount(request.discountAmount());
        }
        if (fee.getDiscountAmount().compareTo(fee.getTotalAmount()) > 0) {
            throw new BadRequestException("Discount cannot exceed total amount");
        }
        BigDecimal newPayable = fee.getTotalAmount().subtract(fee.getDiscountAmount());
        if (newPayable.compareTo(fee.getAmountPaid()) < 0) {
            throw new ConflictException("Payable amount cannot be lower than the " + fee.getAmountPaid()
                    + " already paid");
        }
        if (request.dueDate() != null) {
            fee.setDueDate(request.dueDate());
            fee.setLastReminderOn(null);
        }
        fee.recalculate();

        auditService.log(AuditAction.UPDATE, ENTITY, id, fee.getOrganization().getId(),
                "Fee account updated: payable " + fee.getPayableAmount() + ", due " + fee.getDueDate());
        return FeeResponse.from(feeAccountRepository.findById(id).orElseThrow());
    }

    @Override
    public void cancel(Long id) {
        FeeAccount fee = feeAccountRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Fee account not found with id: " + id));
        currentUserService.assertInScope(fee.getOrganization(), "Fee account not found with id: " + id);

        if (fee.getAmountPaid().signum() > 0) {
            throw new ConflictException("Cannot cancel a fee account with recorded payments; cancel the payments first");
        }
        fee.cancel();
        auditService.log(AuditAction.STATUS_CHANGE, ENTITY, id, fee.getOrganization().getId(), "Fee account cancelled");
    }

    @Override
    @Transactional(readOnly = true)
    public FinanceSummaryResponse summary(Long organizationId, LocalDate from, LocalDate to) {
        Long scope = currentUserService.readScope(organizationId);

        Object[] totals = feeAccountRepository.totals(scope).get(0);

        Map<FeeStatus, Long> byStatus = new EnumMap<>(FeeStatus.class);
        for (Object[] row : feeAccountRepository.countByStatus(scope)) {
            byStatus.put((FeeStatus) row[0], (Long) row[1]);
        }

        Object[] overdue = feeAccountRepository.overdueTotals(scope, LocalDate.now()).get(0);

        long successCount = 0;
        long cancelledCount = 0;
        BigDecimal successAmount = BigDecimal.ZERO;
        BigDecimal cancelledAmount = BigDecimal.ZERO;
        for (Object[] row : paymentRepository.totalsByStatus(scope, from, to)) {
            if (row[0] == PaymentStatus.SUCCESS) {
                successCount = (Long) row[1];
                successAmount = toDecimal(row[2]);
            } else if (row[0] == PaymentStatus.CANCELLED) {
                cancelledCount = (Long) row[1];
                cancelledAmount = toDecimal(row[2]);
            }
        }

        return new FinanceSummaryResponse(
                scope,
                (Long) totals[0],
                toDecimal(totals[1]),
                toDecimal(totals[2]),
                toDecimal(totals[3]),
                toDecimal(totals[4]),
                toDecimal(totals[5]),
                byStatus.getOrDefault(FeeStatus.PENDING, 0L),
                byStatus.getOrDefault(FeeStatus.PARTIALLY_PAID, 0L),
                byStatus.getOrDefault(FeeStatus.PAID, 0L),
                byStatus.getOrDefault(FeeStatus.CANCELLED, 0L),
                (Long) overdue[0],
                toDecimal(overdue[1]),
                successCount,
                successAmount,
                cancelledCount,
                cancelledAmount);
    }

    @Override
    @Transactional(readOnly = true)
    public FeeAccount requireReadable(Long id) {
        FeeAccount fee = feeAccountRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Fee account not found with id: " + id));
        currentUserService.assertInScope(fee.getOrganization(), "Fee account not found with id: " + id);
        if (currentUserService.hasRole(RoleConstants.STUDENT)
                && !fee.getEnrollment().getStudent().getId().equals(currentUserService.getCurrentUserId())) {
            throw new ResourceNotFoundException("Fee account not found with id: " + id);
        }
        return fee;
    }

    /** What to look for, or null when there is nothing to look for. */
    static String searchText(String search) {
        return search == null || search.isBlank() ? null : search.trim();
    }

    public static BigDecimal toDecimal(Object value) {
        if (value == null) {
            return BigDecimal.ZERO;
        }
        if (value instanceof BigDecimal decimal) {
            return decimal;
        }
        return new BigDecimal(value.toString());
    }
}
