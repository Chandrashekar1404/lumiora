package com.lumiora.auth.dto;

/**
 * Returned by login, refresh, change-password and reset flows.
 *
 * @param token        short-lived JWT access token (send as {@code Authorization: Bearer ...})
 * @param refreshToken opaque token for {@code POST /api/auth/refresh}; rotated on every use
 * @param expiresIn    access-token lifetime in seconds
 */
public record AuthResponse(
        String token,
        String refreshToken,
        String tokenType,
        long expiresIn,
        String email,
        String role,
        CurrentUserResponse user) {
}
