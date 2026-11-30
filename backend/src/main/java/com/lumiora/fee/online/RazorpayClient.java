package com.lumiora.fee.online;

import com.lumiora.exception.ServiceUnavailableException;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.json.JsonParser;
import org.springframework.boot.json.JsonParserFactory;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Map;

/**
 * Minimal Razorpay REST client (Orders API, Payments API) plus signature
 * verification for checkout callbacks and webhooks.
 *
 * @see <a href="https://razorpay.com/docs/api/orders/">Razorpay Orders API</a>
 */
@Component
public class RazorpayClient {

    private static final Logger log = LoggerFactory.getLogger(RazorpayClient.class);

    private final boolean enabled;
    private final String keyId;
    private final String keySecret;
    private final String webhookSecret;
    private final RestClient restClient;
    private final JsonParser jsonParser = JsonParserFactory.getJsonParser();

    public RazorpayClient(
            @Value("${lumiora.razorpay.enabled:false}") boolean enabled,
            @Value("${lumiora.razorpay.key-id:}") String keyId,
            @Value("${lumiora.razorpay.key-secret:}") String keySecret,
            @Value("${lumiora.razorpay.webhook-secret:}") String webhookSecret,
            @Value("${lumiora.razorpay.base-url:https://api.razorpay.com}") String baseUrl) {

        this.enabled = enabled;
        this.keyId = keyId;
        this.keySecret = keySecret;
        this.webhookSecret = webhookSecret;
        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .defaultHeaders(headers -> {
                    if (!keyId.isBlank()) {
                        headers.setBasicAuth(keyId, keySecret);
                    }
                })
                .build();
    }

    public boolean isEnabled() {
        return enabled && !keyId.isBlank() && !keySecret.isBlank();
    }

    public String getKeyId() {
        return keyId;
    }

    /**
     * Creates an order. Amount is in paise (smallest currency unit).
     *
     * @return the Razorpay order id
     */
    public String createOrder(long amountInPaise, String currency, String receipt, Map<String, String> notes) {
        requireEnabled();
        StringBuilder notesJson = new StringBuilder("{");
        notes.forEach((key, value) -> {
            if (notesJson.length() > 1) {
                notesJson.append(',');
            }
            notesJson.append(quote(key)).append(':').append(quote(value));
        });
        notesJson.append('}');

        String body = "{\"amount\":" + amountInPaise
                + ",\"currency\":" + quote(currency)
                + ",\"receipt\":" + quote(receipt)
                + ",\"notes\":" + notesJson + "}";

        Map<String, Object> response = call(() -> restClient.post()
                .uri("/v1/orders")
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(String.class));

        Object id = response.get("id");
        if (id == null) {
            throw new ServiceUnavailableException("Payment gateway did not return an order id");
        }
        return id.toString();
    }

    /** Fetches a payment (status, amount in paise, method, order_id). */
    public Map<String, Object> fetchPayment(String paymentId) {
        requireEnabled();
        return call(() -> restClient.get()
                .uri("/v1/payments/{id}", paymentId)
                .retrieve()
                .body(String.class));
    }

    /** Checkout callback signature: HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
    public boolean isValidPaymentSignature(String orderId, String paymentId, String signature) {
        if (!isEnabled() || orderId == null || paymentId == null || signature == null) {
            return false;
        }
        return constantTimeEquals(hmacSha256Hex(orderId + "|" + paymentId, keySecret), signature);
    }

    /** Webhook signature: HMAC_SHA256(raw request body, webhook_secret). */
    public boolean isValidWebhookSignature(String payload, String signature) {
        if (webhookSecret.isBlank() || payload == null || signature == null) {
            return false;
        }
        return constantTimeEquals(hmacSha256Hex(payload, webhookSecret), signature);
    }

    public Map<String, Object> parse(String json) {
        return jsonParser.parseMap(json);
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private void requireEnabled() {
        if (!isEnabled()) {
            throw new ServiceUnavailableException("Online payments are not enabled");
        }
    }

    private Map<String, Object> call(java.util.function.Supplier<String> request) {
        try {
            String raw = request.get();
            return raw == null ? Map.of() : jsonParser.parseMap(raw);
        } catch (RestClientException exception) {
            log.warn("Razorpay request failed: {}", exception.getMessage());
            throw new ServiceUnavailableException("Payment gateway request failed. Please try again.");
        }
    }

    static String hmacSha256Hex(String payload, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException | InvalidKeyException exception) {
            throw new IllegalStateException("HMAC-SHA256 unavailable", exception);
        }
    }

    private static boolean constantTimeEquals(String expected, String actual) {
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                actual.trim().toLowerCase().getBytes(StandardCharsets.UTF_8));
    }

    private static String quote(String value) {
        if (value == null) {
            return "null";
        }
        StringBuilder out = new StringBuilder("\"");
        for (char c : value.toCharArray()) {
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                default -> {
                    if (c < 0x20) {
                        out.append(String.format("\\u%04x", (int) c));
                    } else {
                        out.append(c);
                    }
                }
            }
        }
        return out.append('"').toString();
    }
}
