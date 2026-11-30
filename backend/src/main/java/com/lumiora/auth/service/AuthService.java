package com.lumiora.auth.service;

import com.lumiora.auth.dto.AuthResponse;
import com.lumiora.auth.dto.ChangePasswordRequest;
import com.lumiora.auth.dto.CurrentUserResponse;
import com.lumiora.auth.dto.ForgotPasswordRequest;
import com.lumiora.auth.dto.LoginRequest;
import com.lumiora.auth.dto.LogoutRequest;
import com.lumiora.auth.dto.ResetPasswordRequest;
import com.lumiora.auth.dto.UpdateProfileRequest;

public interface AuthService {

    AuthResponse login(LoginRequest request, String userAgent);

    AuthResponse refresh(String refreshToken, String userAgent);

    void logout(LogoutRequest request);

    CurrentUserResponse me();

    CurrentUserResponse updateMe(UpdateProfileRequest request);

    AuthResponse changePassword(ChangePasswordRequest request, String userAgent);

    void forgotPassword(ForgotPasswordRequest request);

    void resetPassword(ResetPasswordRequest request);
}
