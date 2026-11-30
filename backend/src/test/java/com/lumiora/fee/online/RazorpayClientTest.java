package com.lumiora.fee.online;

import com.lumiora.fee.entity.PaymentMethod;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class RazorpayClientTest {

    private final RazorpayClient client = new RazorpayClient(
            true, "rzp_test_key", "test_key_secret", "whsec_test", "https://api.razorpay.com");

    @Test
    void validCheckoutSignatureIsAccepted() {
        // HMAC-SHA256("order_IluGWxBm9U8zJ8|pay_IluGzzUw5fdg7v", "test_key_secret")
        String signature = "f013e5299aa412186ac7262a2e801d6a278191a58f7c174f6b665cb44f9084f3";
        assertThat(client.isValidPaymentSignature("order_IluGWxBm9U8zJ8", "pay_IluGzzUw5fdg7v", signature)).isTrue();
        assertThat(client.isValidPaymentSignature("order_IluGWxBm9U8zJ8", "pay_other", signature)).isFalse();
        assertThat(client.isValidPaymentSignature("order_IluGWxBm9U8zJ8", "pay_IluGzzUw5fdg7v", null)).isFalse();
    }

    @Test
    void webhookSignatureCoversTheRawBody() {
        String body = "{\"event\":\"payment.captured\"}";
        String signature = "4f463a57dd128675850163391f0311888616d57bccca75c774c9cdb28134f851";
        assertThat(client.isValidWebhookSignature(body, signature)).isTrue();
        assertThat(client.isValidWebhookSignature(body + " ", signature)).isFalse();
    }

    @Test
    void disabledClientRejectsEverything() {
        RazorpayClient disabled = new RazorpayClient(false, "", "", "", "https://api.razorpay.com");
        assertThat(disabled.isEnabled()).isFalse();
        assertThat(disabled.isValidPaymentSignature("o", "p", "s")).isFalse();
        assertThat(disabled.isValidWebhookSignature("{}", "s")).isFalse();
    }

    @Test
    void gatewayMethodsMapToPaymentMethods() {
        assertThat(OnlinePaymentService.mapMethod("upi")).isEqualTo(PaymentMethod.UPI);
        assertThat(OnlinePaymentService.mapMethod("card")).isEqualTo(PaymentMethod.CARD);
        assertThat(OnlinePaymentService.mapMethod("netbanking")).isEqualTo(PaymentMethod.BANK_TRANSFER);
        assertThat(OnlinePaymentService.mapMethod("wallet")).isEqualTo(PaymentMethod.ONLINE);
    }

    @Test
    void parsesGatewayJson() {
        assertThat(client.parse("{\"id\":\"order_1\",\"amount\":50000}"))
                .containsEntry("id", "order_1")
                .containsKey("amount");
    }
}
