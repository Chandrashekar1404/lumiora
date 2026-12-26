package com.lumiora.fee.entity;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.lumiora.enrollment.entity.Enrollment;
import com.lumiora.entity.base.BaseEntity;
import com.lumiora.organization.entity.Organization;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "fee_accounts", uniqueConstraints = {
        @UniqueConstraint(name = "uk_fee_account_enrollment", columnNames = "enrollment_id")
})
@Getter
@Setter
@NoArgsConstructor
public class FeeAccount extends BaseEntity {

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "enrollment_id", nullable = false, unique = true)
    private Enrollment enrollment;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "organization_id", nullable = false)
    private Organization organization;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal totalAmount;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal discountAmount = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal payableAmount;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amountPaid = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal balanceAmount;

    @Column
    private LocalDate dueDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private FeeStatus status = FeeStatus.PENDING;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "last_reminder_on")
    private LocalDate lastReminderOn;

    public boolean isOverdue() {
        return active
                && dueDate != null
                && dueDate.isBefore(LocalDate.now())
                && balanceAmount != null
                && balanceAmount.signum() > 0;
    }

    /** Recomputes payable, balance and status from the amounts. */
    public void recalculate() {
        BigDecimal discount = discountAmount == null ? BigDecimal.ZERO : discountAmount;
        BigDecimal paid = amountPaid == null ? BigDecimal.ZERO : amountPaid;
        this.payableAmount = totalAmount.subtract(discount);
        this.balanceAmount = payableAmount.subtract(paid);
        if (status == FeeStatus.CANCELLED) {
            return;
        }
        if (balanceAmount.signum() <= 0) {
            status = FeeStatus.PAID;
        } else if (paid.signum() > 0) {
            status = FeeStatus.PARTIALLY_PAID;
        } else {
            status = FeeStatus.PENDING;
        }
    }

    public void applyPayment(BigDecimal amount) {
        this.amountPaid = (amountPaid == null ? BigDecimal.ZERO : amountPaid).add(amount);
        recalculate();
    }

    public void reversePayment(BigDecimal amount) {
        BigDecimal paid = (amountPaid == null ? BigDecimal.ZERO : amountPaid).subtract(amount);
        this.amountPaid = paid.signum() < 0 ? BigDecimal.ZERO : paid;
        recalculate();
    }

    public void cancel() {
        this.status = FeeStatus.CANCELLED;
        this.active = false;
    }

    /** Charges a cancelled account again with new terms, e.g. when the student re-enrolls. */
    public void reopen(BigDecimal totalAmount, BigDecimal discountAmount, LocalDate dueDate) {
        if (status != FeeStatus.CANCELLED) {
            throw new IllegalStateException("Only a cancelled fee account can be reopened");
        }
        this.totalAmount = totalAmount;
        this.discountAmount = discountAmount;
        this.dueDate = dueDate;
        this.lastReminderOn = null;
        this.active = true;
        this.status = FeeStatus.PENDING;
        recalculate();
    }
}