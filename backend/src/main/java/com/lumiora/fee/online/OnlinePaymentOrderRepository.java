package com.lumiora.fee.online;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface OnlinePaymentOrderRepository extends JpaRepository<OnlinePaymentOrder, Long> {

    @EntityGraph(attributePaths = {"feeAccount", "feeAccount.enrollment", "feeAccount.enrollment.student", "organization"})
    Optional<OnlinePaymentOrder> findByGatewayOrderId(String gatewayOrderId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM OnlinePaymentOrder o WHERE o.gatewayOrderId = :orderId")
    Optional<OnlinePaymentOrder> findByGatewayOrderIdForUpdate(@Param("orderId") String gatewayOrderId);
}
