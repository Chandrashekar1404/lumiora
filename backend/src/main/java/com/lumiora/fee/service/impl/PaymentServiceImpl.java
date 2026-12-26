package com.lumiora.fee.service.impl;

import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.common.constants.RoleConstants;
import com.lumiora.common.mail.EmailService;
import com.lumiora.common.pdf.PdfService;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.exception.BadRequestException;
import com.lumiora.exception.ConflictException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.fee.dto.PaymentCreateRequest;
import com.lumiora.fee.dto.PaymentResponse;
import com.lumiora.fee.dto.PaymentUpdateRequest;
import com.lumiora.fee.entity.FeeAccount;
import com.lumiora.fee.entity.FeeStatus;
import com.lumiora.fee.entity.Payment;
import com.lumiora.fee.entity.PaymentMethod;
import com.lumiora.fee.entity.PaymentStatus;
import com.lumiora.fee.repository.FeeAccountRepository;
import com.lumiora.fee.repository.PaymentRepository;
import com.lumiora.fee.service.PaymentService;
import com.lumiora.notification.entity.NotificationType;
import com.lumiora.notification.service.NotificationPublisher;
import com.lumiora.repository.UserRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * Payment recording and cancellation. Every balance change locks the fee
 * account row first (then the payment row, always in that order) so
 * concurrent requests cannot overpay an account or double-cancel a payment.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class PaymentServiceImpl implements PaymentService {

    private static final String ENTITY = "Payment";

    private final PaymentRepository paymentRepository;
    private final FeeAccountRepository feeAccountRepository;
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;
    private final AuditService auditService;
    private final NotificationPublisher notificationPublisher;
    private final PdfService pdfService;
    private final EmailService emailService;

    @Override
    public PaymentResponse record(Long feeAccountId, PaymentCreateRequest request) {
        FeeAccount fee = lockFeeAccount(feeAccountId);
        currentUserService.assertInScope(fee.getOrganization(), "Fee account not found with id: " + feeAccountId);

        Payment payment = new Payment();
        payment.setAmount(request.getAmount());
        payment.setPaymentDate(request.getPaymentDate());
        payment.setPaymentMethod(request.getPaymentMethod());
        payment.setReferenceNumber(request.getReferenceNumber());
        payment.setInstallmentNumber(request.getInstallmentNumber());
        payment.setNotes(request.getNotes());
        payment.setRecordedBy(userRepository.getReferenceById(currentUserService.getCurrentUserId()));

        Payment saved = apply(fee, payment);
        return PaymentResponse.from(paymentRepository.findById(saved.getId()).orElseThrow());
    }

    @Override
    public Payment recordGatewayPayment(
            Long feeAccountId, BigDecimal amount, PaymentMethod method,
            String gatewayOrderId, String gatewayPaymentId) {

        Optional<Payment> existing = paymentRepository.findByGatewayPaymentId(gatewayPaymentId);
        if (existing.isPresent()) {
            return existing.get();
        }

        FeeAccount fee = lockFeeAccount(feeAccountId);

        // Re-check after acquiring the lock in case a concurrent callback won.
        existing = paymentRepository.findByGatewayPaymentId(gatewayPaymentId);
        if (existing.isPresent()) {
            return existing.get();
        }

        Payment payment = new Payment();
        payment.setAmount(amount);
        payment.setPaymentDate(LocalDate.now());
        payment.setPaymentMethod(method);
        payment.setReferenceNumber(gatewayPaymentId);
        payment.setNotes("Online payment via Razorpay");
        payment.setGatewayOrderId(gatewayOrderId);
        payment.setGatewayPaymentId(gatewayPaymentId);
        return apply(fee, payment);
    }

    private Payment apply(FeeAccount fee, Payment payment) {
        if (fee.getStatus() == FeeStatus.CANCELLED || !fee.isActive()) {
            throw new ConflictException("Cannot record a payment for a cancelled or inactive fee account");
        }
        if (payment.getAmount() == null || payment.getAmount().signum() <= 0) {
            throw new BadRequestException("Payment amount must be greater than zero");
        }
        if (payment.getAmount().compareTo(fee.getBalanceAmount()) > 0) {
            throw new ConflictException("Payment amount " + payment.getAmount()
                    + " exceeds the pending balance " + fee.getBalanceAmount());
        }

        payment.setFeeAccount(fee);
        payment.setOrganization(fee.getOrganization());
        payment.setStatus(PaymentStatus.SUCCESS);
        Payment saved = paymentRepository.save(payment);
        saved.setReceiptNumber(receiptNumber(saved));

        fee.applyPayment(saved.getAmount());

        auditService.log(AuditAction.PAYMENT, ENTITY, saved.getId(), fee.getOrganization().getId(),
                "Payment " + saved.getReceiptNumber() + " of " + saved.getAmount() + " via " + saved.getPaymentMethod()
                        + "; balance now " + fee.getBalanceAmount());

        notificationPublisher.notify(fee.getEnrollment().getStudent(), NotificationType.PAYMENT,
                "Payment received - " + saved.getReceiptNumber(),
                "We received your payment of " + saved.getAmount() + " on " + saved.getPaymentDate()
                        + " (receipt " + saved.getReceiptNumber() + "). Remaining balance: "
                        + fee.getBalanceAmount() + ".",
                false);
        emailReceipt(saved);
        return saved;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<PaymentResponse> search(
            Long organizationId, Long feeAccountId, Long studentId, PaymentMethod method,
            PaymentStatus status, LocalDate from, LocalDate to, String search, Pageable pageable) {

        Long scope = currentUserService.readScope(organizationId);
        return PageResponse.of(
                paymentRepository.search(scope, feeAccountId, studentId, method, status, from, to,
                        FeeServiceImpl.searchText(search), pageable),
                PaymentResponse::from);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PaymentResponse> listForFee(Long feeAccountId) {
        FeeAccount fee = feeAccountRepository.findById(feeAccountId)
                .orElseThrow(() -> new ResourceNotFoundException("Fee account not found with id: " + feeAccountId));
        currentUserService.assertInScope(fee.getOrganization(), "Fee account not found with id: " + feeAccountId);
        return paymentRepository.findAllByFeeAccount_IdOrderByPaymentDateDesc(feeAccountId).stream()
                .map(PaymentResponse::from)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<PaymentResponse> listForStudent(Long studentId) {
        return paymentRepository.findAllByFeeAccount_Enrollment_Student_IdOrderByPaymentDateDesc(studentId).stream()
                .map(PaymentResponse::from)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public PaymentResponse get(Long id) {
        return PaymentResponse.from(requireReadable(id));
    }

    @Override
    public PaymentResponse update(Long id, PaymentUpdateRequest request) {
        Payment payment = findScoped(id);
        if (payment.getStatus() == PaymentStatus.CANCELLED) {
            throw new ConflictException("Cannot update a cancelled payment");
        }
        if (request.getPaymentMethod() != null) {
            payment.setPaymentMethod(request.getPaymentMethod());
        }
        if (request.getReferenceNumber() != null) {
            payment.setReferenceNumber(request.getReferenceNumber());
        }
        if (request.getNotes() != null) {
            payment.setNotes(request.getNotes());
        }
        auditService.log(AuditAction.UPDATE, ENTITY, id, payment.getOrganization().getId(), "Payment details corrected");
        return PaymentResponse.from(payment);
    }

    @Override
    public PaymentResponse cancel(Long id, String reason) {
        Payment unlocked = findScoped(id);

        // Lock order: fee account, then payment.
        FeeAccount fee = lockFeeAccount(unlocked.getFeeAccount().getId());
        Payment payment = paymentRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Payment not found with id: " + id));

        if (payment.getStatus() == PaymentStatus.CANCELLED) {
            throw new ConflictException("Payment is already cancelled");
        }
        if (payment.getGatewayPaymentId() != null) {
            throw new ConflictException(
                    "Online payments must be refunded through Razorpay; record the refund there first");
        }

        payment.setStatus(PaymentStatus.CANCELLED);
        payment.setCancelledAt(LocalDateTime.now());
        payment.setCancellationReason(reason);
        fee.reversePayment(payment.getAmount());

        auditService.log(AuditAction.STATUS_CHANGE, ENTITY, id, fee.getOrganization().getId(),
                "Payment " + payment.getReceiptNumber() + " cancelled"
                        + (reason != null ? ": " + reason : "") + "; balance now " + fee.getBalanceAmount());
        return PaymentResponse.from(paymentRepository.findById(id).orElseThrow());
    }

    @Override
    @Transactional(readOnly = true)
    public Payment requireReadable(Long id) {
        Payment payment = paymentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Payment not found with id: " + id));
        currentUserService.assertInScope(payment.getOrganization(), "Payment not found with id: " + id);
        if (currentUserService.hasRole(RoleConstants.STUDENT)
                && !payment.getFeeAccount().getEnrollment().getStudent().getId()
                .equals(currentUserService.getCurrentUserId())) {
            throw new ResourceNotFoundException("Payment not found with id: " + id);
        }
        return payment;
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private Payment findScoped(Long id) {
        Payment payment = paymentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Payment not found with id: " + id));
        currentUserService.assertInScope(payment.getOrganization(), "Payment not found with id: " + id);
        return payment;
    }

    private FeeAccount lockFeeAccount(Long feeAccountId) {
        feeAccountRepository.findByIdForUpdate(feeAccountId)
                .orElseThrow(() -> new ResourceNotFoundException("Fee account not found with id: " + feeAccountId));
        // Re-read with associations (same persistence context, row stays locked).
        return feeAccountRepository.findById(feeAccountId).orElseThrow();
    }

    private void emailReceipt(Payment payment) {
        if (!emailService.isEnabled()) {
            return;
        }
        var student = payment.getFeeAccount().getEnrollment().getStudent();
        emailService.sendWithAttachment(
                student.getEmail(),
                "Payment receipt " + payment.getReceiptNumber(),
                "Hello " + student.getFirstName() + ",\n\nThank you for your payment of " + payment.getAmount()
                        + ". Your receipt is attached.\n\nRemaining balance: "
                        + payment.getFeeAccount().getBalanceAmount() + "\n\n- " + payment.getOrganization().getName(),
                payment.getReceiptNumber() + ".pdf",
                pdfService.paymentReceipt(payment),
                "application/pdf");
    }

    @Override
    @Transactional(readOnly = true)
    public byte[] receiptPdf(Long id) {
        return pdfService.paymentReceipt(requireReadable(id));
    }

    private static String receiptNumber(Payment payment) {
        return String.format("RCPT-%d-%06d", payment.getPaymentDate().getYear(), payment.getId());
    }
}
