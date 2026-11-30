package com.lumiora.auth.dto;

/**
 * @param refreshToken the session to end; optional when allDevices is true
 * @param allDevices   end every session of the user
 */
public record LogoutRequest(String refreshToken, boolean allDevices) {
}
