package com.lumiora.fee.online;

import com.lumiora.audit.entity.AuditAction;
import com.lumiora.audit.service.AuditService;
import com.lumiora.common.security.CurrentUserService;
import com.lumiora.entity.auth.User;
import com.lumiora.exception.BadRequestException;
import com.lumiora.exception.ConflictException;
import com.lumiora.exception.ResourceNotFoundException;
import com.lumiora.fee.dto.PaymentResponse;
import com.lumiora.fee.entity.FeeAccount;
import com.lumiora.fee.entity.FeeStatus;
import com.lumiora.fee.entity.Payment;
import com.lumiora.fee.entity.PaymentMethod;
import com.lumiora.fee.repository.PaymentRepository;
import com.lumiora.fee.service.FeeService;
import com.lumiora.fee.service.PaymentService;
import com.lumiora.repository.UserRepository;

import lombok.RequiredArgsConstructor;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;
import java.util.Optional;

/**
 * Online fee payments with Razorpay:
 * <ol>
 *   <li>{@link #createOrder} creates a gateway order for the fee balance (or part of it)</li>
 *   <li>the frontend opens Razorpay Checkout with the returned details</li>
 *   <li>{@link #verify} checks the checkout signature, confirms the payment with
 *       Razorpay and records it against the fee account</li>
 *   <li>{@link #handleWebhook} is the server-to-server safety net for the same
 *       events; recording is idempotent on the Razorpay payment id</li>
 * </ol>
 */
@Service
@RequiredArgsConstructor
public class OnlinePaymentService {

    private static final Logger log = LoggerFactory.getLogger(OnlinePaymentService.class);
    private static final String CURRENCY = "INR";

    private final RazorpayClient razorpay;
    private final OnlinePaymentOrderRepository orderRepository;
    private final FeeService feeService;
    private final PaymentService paymentService;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;
    private final AuditService auditService;

    @Transactional
    public OnlinePaymentDtos.CreateOrderResponse createOrder(OnlinePaymentDtos.CreateOrderRequest request) {
        FeeAccount fee = feeService.requireReadable(request.feeAccountId());

        if (!fee.isActive() || fee.getStatus() == FeeStatus.CANCELLED) {
            throw new ConflictException("This fee account is not payable");
        }
        if (fee.getBalanceAmount().signum() <= 0) {
            throw new ConflictException("There is no outstanding balance on this fee account");
        }
        BigDecimal amount = request.amount() != null ? request.amount() : fee.getBalanceAmount();
        if (amount.compareTo(fee.getBalanceAmount()) > 0) {
            throw new BadRequestException("Amount cannot exceed the outstanding balance " + fee.getBalanceAmount());
        }

        long paise = amount.setScale(2, RoundingMode.HALF_UP).movePointRight(2).longValueExact();
        String receipt = "fee-" + fee.getId() + "-" + System.currentTimeMillis();
        String orderId = razorpay.createOrder(paise, CURRENCY, receipt, Map.of(
                "feeAccountId", String.valueOf(fee.getId()),
                "organizationId", String.valueOf(fee.getOrganization().getId())));

        OnlinePaymentOrder order = new OnlinePaymentOrder();
        order.setGatewayOrderId(orderId);
        order.setFeeAccount(fee);
        order.setOrganization(fee.getOrganization());
        order.setCreatedBy(userRepository.getReferenceById(currentUserService.getCurrentUserId()));
        order.setAmount(amount);
        order.setCurrency(CURRENCY);
        order.setStatus(OnlineOrderStatus.CREATED);
        orderRepository.save(order);

        User student = fee.getEnrollment().getStudent();
        return new OnlinePaymentDtos.CreateOrderResponse(
                razorpay.getKeyId(),
                orderId,
                paise,
                amount,
                CURRENCY,
                fee.getId(),
                fee.getOrganization().getName(),
                "Fee payment - " + fee.getEnrollment().getBatch().getName(),
                student.getFullName(),
                student.getEmail(),
                student.getPhone());
    }

    @Transactional(noRollbackFor = BadRequestException.class)
    public PaymentResponse verify(OnlinePaymentDtos.VerifyRequest request) {
        OnlinePaymentOrder order = orderRepository.findByGatewayOrderId(request.razorpayOrderId())
                .orElseThrow(() -> new ResourceNotFoundException("Payment order not found"));

        // Same visibility rules as the fee account (students: own only).
        feeService.requireReadable(order.getFeeAccount().getId());

        if (!razorpay.isValidPaymentSignature(
                request.razorpayOrderId(), request.razorpayPaymentId(), request.razorpaySignature())) {
            markFailed(order.getGatewayOrderId(), "Invalid checkout signature");
            throw new BadRequestException("Payment verification failed");
        }

        Map<String, Object> gatewayPayment = razorpay.fetchPayment(request.razorpayPaymentId());
        Payment payment = recordCaptured(order.getGatewayOrderId(), request.razorpayPaymentId(), gatewayPayment);
        return PaymentResponse.from(paymentRepository.findById(payment.getId()).orElseThrow());
    }

    /**
     * Processes a Razorpay webhook. Returns normally for events we ignore so
     * Razorpay does not retry them; invalid signatures are rejected.
     */
    @Transactional(noRollbackFor = {ResourceNotFoundException.class, ConflictException.class})
    @SuppressWarnings("unchecked")
    public void handleWebhook(String payload, String signature) {
        if (!razorpay.isValidWebhookSignature(payload, signature)) {
            throw new BadRequestException("Invalid webhook signature");
        }

        Map<String, Object> event = razorpay.parse(payload);
        String type = String.valueOf(event.get("event"));
        Map<String, Object> body = (Map<String, Object>) event.getOrDefault("payload", Map.of());
        Map<String, Object> paymentWrapper = (Map<String, Object>) body.getOrDefault("payment", Map.of());
        Map<String, Object> paymentEntity = (Map<String, Object>) paymentWrapper.getOrDefault("entity", Map.of());

        String orderId = (String) paymentEntity.get("order_id");
        String paymentId = (String) paymentEntity.get("id");
        if (orderId == null || paymentId == null) {
            log.debug("Ignoring Razorpay webhook {} without payment/order id", type);
            return;
        }

        try {
            switch (type) {
                case "payment.captured", "order.paid" -> recordCaptured(orderId, paymentId, paymentEntity);
                case "payment.failed" -> markFailed(orderId, String.valueOf(paymentEntity.getOrDefault(
                        "error_description", "Payment failed")));
                default -> log.debug("Ignoring Razorpay webhook {}", type);
            }
        } catch (ResourceNotFoundException | ConflictException exception) {
            // Orders created outside Lumiora, or payments not yet captured:
            // acknowledge so Razorpay does not keep retrying.
            log.info("Razorpay webhook {} for order {} not applied: {}", type, orderId, exception.getMessage());
        }
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private Payment recordCaptured(String orderId, String paymentId, Map<String, Object> gatewayPayment) {
        OnlinePaymentOrder order = orderRepository.findByGatewayOrderIdForUpdate(orderId).orElse(null);
        if (order == null) {
            log.warn("Razorpay payment {} refers to unknown order {}", paymentId, orderId);
            throw new ResourceNotFoundException("Payment order not found");
        }

        Optional<Payment> existing = paymentRepository.findByGatewayPaymentId(paymentId);
        if (existing.isPresent()) {
            return existing.get();
        }

        String status = String.valueOf(gatewayPayment.get("status"));
        if (!"captured".equals(status) && !"authorized".equals(status)) {
            throw new ConflictException("Payment is not completed yet (status: " + status + ")");
        }
        if (!orderId.equals(gatewayPayment.get("order_id"))) {
            throw new BadRequestException("Payment does not belong to this order");
        }
        long paidPaise = ((Number) gatewayPayment.get("amount")).longValue();
        BigDecimal paid = BigDecimal.valueOf(paidPaise).movePointLeft(2);
        if (paid.compareTo(order.getAmount()) != 0) {
            log.warn("Razorpay amount mismatch for order {}: expected {}, got {}", orderId, order.getAmount(), paid);
            throw new BadRequestException("Paid amount does not match the order amount");
        }

        Payment payment = paymentService.recordGatewayPayment(
                order.getFeeAccount().getId(), paid, mapMethod(String.valueOf(gatewayPayment.get("method"))),
                orderId, paymentId);

        order.setStatus(OnlineOrderStatus.PAID);
        order.setGatewayPaymentId(paymentId);
        order.setPayment(payment);
        order.setFailureReason(null);
        auditService.log(AuditAction.PAYMENT, "OnlinePaymentOrder", order.getId(), order.getOrganization().getId(),
                "Razorpay payment " + paymentId + " captured for " + paid);
        return payment;
    }

    private void markFailed(String orderId, String reason) {
        orderRepository.findByGatewayOrderIdForUpdate(orderId)
                .filter(order -> order.getStatus() == OnlineOrderStatus.CREATED)
                .ifPresent(order -> {
                    order.setStatus(OnlineOrderStatus.FAILED);
                    order.setFailureReason(reason.length() > 500 ? reason.substring(0, 500) : reason);
                });
    }

    static PaymentMethod mapMethod(String method) {
        return switch (method == null ? "" : method) {
            case "upi" -> PaymentMethod.UPI;
            case "card", "emi" -> PaymentMethod.CARD;
            case "netbanking" -> PaymentMethod.BANK_TRANSFER;
            default -> PaymentMethod.ONLINE;
        };
    }

}
