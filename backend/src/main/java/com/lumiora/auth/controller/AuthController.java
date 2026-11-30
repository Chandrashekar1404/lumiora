package com.lumiora.auth.controller;

import com.lumiora.auth.dto.AuthResponse;
import com.lumiora.auth.dto.ChangePasswordRequest;
import com.lumiora.auth.dto.CurrentUserResponse;
import com.lumiora.auth.dto.ForgotPasswordRequest;
import com.lumiora.auth.dto.LoginRequest;
import com.lumiora.auth.dto.LogoutRequest;
import com.lumiora.auth.dto.RefreshTokenRequest;
import com.lumiora.auth.dto.ResetPasswordRequest;
import com.lumiora.auth.dto.UpdateProfileRequest;
import com.lumiora.auth.service.AuthService;
import com.lumiora.dto.response.ApiResponse;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication", description = "Login, tokens, current user and passwords")
public class AuthController {

    private final AuthService authService;

    @PostMapping("/login")
    @Operation(summary = "Log in with email and password")
    public ApiResponse<AuthResponse> login(
            @Valid @RequestBody LoginRequest request,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {

        return ApiResponse.success("Login successful", authService.login(request, userAgent));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Exchange a refresh token for new access and refresh tokens")
    public ApiResponse<AuthResponse> refresh(
            @Valid @RequestBody RefreshTokenRequest request,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {

        return ApiResponse.success("Token refreshed", authService.refresh(request.refreshToken(), userAgent));
    }

    @PostMapping("/logout")
    @Operation(summary = "Revoke a refresh token, or all sessions with allDevices=true")
    public ApiResponse<Void> logout(@RequestBody(required = false) LogoutRequest request) {
        authService.logout(request);
        return ApiResponse.success("Logged out");
    }

    @GetMapping("/me")
    @Operation(summary = "Current user's account details")
    public ApiResponse<CurrentUserResponse> me() {
        return ApiResponse.success("Current user fetched", authService.me());
    }

    @PutMapping("/me")
    @Operation(summary = "Update own name or phone")
    public ApiResponse<CurrentUserResponse> updateMe(@Valid @RequestBody UpdateProfileRequest request) {
        return ApiResponse.success("Profile updated", authService.updateMe(request));
    }

    @PostMapping("/change-password")
    @Operation(summary = "Change own password; other sessions are signed out")
    public ApiResponse<AuthResponse> changePassword(
            @Valid @RequestBody ChangePasswordRequest request,
            @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {

        return ApiResponse.success("Password changed", authService.changePassword(request, userAgent));
    }

    @PostMapping("/forgot-password")
    @Operation(summary = "Email a password reset link (always returns success)")
    public ApiResponse<Void> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        authService.forgotPassword(request);
        return ApiResponse.success("If the email is registered, a reset link has been sent");
    }

    @PostMapping("/reset-password")
    @Operation(summary = "Set a new password using the emailed reset token")
    public ApiResponse<Void> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request);
        return ApiResponse.success("Password has been reset. Please log in.");
    }
}
