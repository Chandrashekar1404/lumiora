package com.lumiora.unit;

import com.lumiora.fee.entity.FeeAccount;
import com.lumiora.fee.entity.FeeStatus;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FeeAccountTest {

    private FeeAccount account(String total, String discount) {
        FeeAccount fee = new FeeAccount();
        fee.setTotalAmount(new BigDecimal(total));
        fee.setDiscountAmount(new BigDecimal(discount));
        fee.setAmountPaid(BigDecimal.ZERO);
        fee.setStatus(FeeStatus.PENDING);
        fee.setActive(true);
        fee.recalculate();
        return fee;
    }

    @Test
    void recalculateDerivesPayableAndBalance() {
        FeeAccount fee = account("10000.00", "1500.00");
        assertThat(fee.getPayableAmount()).isEqualByComparingTo("8500.00");
        assertThat(fee.getBalanceAmount()).isEqualByComparingTo("8500.00");
        assertThat(fee.getStatus()).isEqualTo(FeeStatus.PENDING);
    }

    @Test
    void partialAndFullPaymentsUpdateStatus() {
        FeeAccount fee = account("5000.00", "0.00");

        fee.applyPayment(new BigDecimal("2000.00"));
        assertThat(fee.getStatus()).isEqualTo(FeeStatus.PARTIALLY_PAID);
        assertThat(fee.getBalanceAmount()).isEqualByComparingTo("3000.00");

        fee.applyPayment(new BigDecimal("3000.00"));
        assertThat(fee.getStatus()).isEqualTo(FeeStatus.PAID);
        assertThat(fee.getBalanceAmount()).isEqualByComparingTo("0.00");
    }

    @Test
    void reversingAPaymentRestoresBalanceAndNeverGoesNegative() {
        FeeAccount fee = account("5000.00", "0.00");
        fee.applyPayment(new BigDecimal("5000.00"));

        fee.reversePayment(new BigDecimal("5000.00"));
        assertThat(fee.getStatus()).isEqualTo(FeeStatus.PENDING);
        assertThat(fee.getAmountPaid()).isEqualByComparingTo("0.00");

        fee.reversePayment(new BigDecimal("10.00"));
        assertThat(fee.getAmountPaid()).isEqualByComparingTo("0.00");
    }

    @Test
    void cancelledAccountKeepsCancelledStatus() {
        FeeAccount fee = account("5000.00", "0.00");
        fee.cancel();
        fee.recalculate();
        assertThat(fee.getStatus()).isEqualTo(FeeStatus.CANCELLED);
        assertThat(fee.isActive()).isFalse();
    }

    @Test
    void overdueOnlyWhenPastDueWithBalance() {
        FeeAccount fee = account("100.00", "0.00");
        fee.setDueDate(LocalDate.now().minusDays(1));
        assertThat(fee.isOverdue()).isTrue();

        fee.applyPayment(new BigDecimal("100.00"));
        assertThat(fee.isOverdue()).isFalse();

        FeeAccount future = account("100.00", "0.00");
        future.setDueDate(LocalDate.now().plusDays(3));
        assertThat(future.isOverdue()).isFalse();
    }

    @Test
    void reopenRestoresACancelledAccountWithNewTerms() {
        FeeAccount fee = account("10000.00", "0.00");
        fee.setLastReminderOn(LocalDate.of(2026, 12, 1));
        fee.cancel();

        fee.reopen(new BigDecimal("12000.00"), new BigDecimal("2000.00"), LocalDate.of(2027, 1, 5));

        assertThat(fee.isActive()).isTrue();
        assertThat(fee.getStatus()).isEqualTo(FeeStatus.PENDING);
        assertThat(fee.getPayableAmount()).isEqualByComparingTo("10000.00");
        assertThat(fee.getBalanceAmount()).isEqualByComparingTo("10000.00");
        assertThat(fee.getDueDate()).isEqualTo(LocalDate.of(2027, 1, 5));
        assertThat(fee.getLastReminderOn()).isNull();
    }

    @Test
    void reopenRefusesAnAccountThatIsNotCancelled() {
        FeeAccount fee = account("10000.00", "0.00");
        assertThatThrownBy(() -> fee.reopen(BigDecimal.TEN, BigDecimal.ZERO, LocalDate.now()))
                .isInstanceOf(IllegalStateException.class);
        assertThat(fee.getTotalAmount()).isEqualByComparingTo("10000.00");
    }
}
