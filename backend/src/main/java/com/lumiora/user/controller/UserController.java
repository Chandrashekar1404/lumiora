package com.lumiora.user.controller;

import com.lumiora.common.web.PageRequests;
import com.lumiora.dto.response.ApiResponse;
import com.lumiora.dto.response.PageResponse;
import com.lumiora.dto.user.AdminSetPasswordRequest;
import com.lumiora.dto.user.UserCreateRequest;
import com.lumiora.dto.user.UserResponse;
import com.lumiora.dto.user.UserUpdateRequest;
import com.lumiora.entity.auth.UserStatus;
import com.lumiora.service.UserService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Set;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@Tag(name = "Users", description = "User administration (SUPER_ADMIN, ADMIN)")
public class UserController {

    private static final Set<String> SORTABLE = Set.of("firstName", "lastName", "email", "createdAt", "status");

    private final UserService userService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<UserResponse> create(@Valid @RequestBody UserCreateRequest request) {
        return ApiResponse.success("User created successfully", userService.create(request));
    }

    @GetMapping
    @Operation(summary = "Search users with optional role/status/text filters (paginated)")
    public ApiResponse<PageResponse<UserResponse>> search(
            @RequestParam(required = false) String role,
            @RequestParam(required = false) UserStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long organizationId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) String sort) {

        return ApiResponse.success("Users fetched successfully", userService.search(
                organizationId, role, status, PageRequests.search(search),
                PageRequests.of(page, size, sort, SORTABLE, Sort.by("firstName", "lastName"))));
    }

    @GetMapping("/{id}")
    public ApiResponse<UserResponse> get(@PathVariable Long id) {
        return ApiResponse.success("User fetched successfully", userService.get(id));
    }

    @PutMapping("/{id}")
    public ApiResponse<UserResponse> update(@PathVariable Long id, @Valid @RequestBody UserUpdateRequest request) {
        return ApiResponse.success("User updated successfully", userService.update(id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Deactivate a user and end their sessions")
    public ApiResponse<Void> deactivate(@PathVariable Long id) {
        userService.setStatus(id, UserStatus.INACTIVE);
        return ApiResponse.success("User deactivated successfully");
    }

    @PutMapping("/{id}/activate")
    public ApiResponse<Void> activate(@PathVariable Long id) {
        userService.setStatus(id, UserStatus.ACTIVE);
        return ApiResponse.success("User activated successfully");
    }

    @PostMapping("/{id}/unlock")
    @Operation(summary = "Clear a lockout caused by failed logins")
    public ApiResponse<Void> unlock(@PathVariable Long id) {
        userService.unlock(id);
        return ApiResponse.success("User unlocked successfully");
    }

    @PutMapping("/{id}/password")
    @Operation(summary = "Set a new password for a user (ends their sessions)")
    public ApiResponse<Void> setPassword(@PathVariable Long id, @Valid @RequestBody AdminSetPasswordRequest request) {
        userService.setPassword(id, request.newPassword());
        return ApiResponse.success("Password updated successfully");
    }

    @PostMapping("/{id}/send-password-reset")
    @Operation(summary = "Email the user a password reset link")
    public ApiResponse<Void> sendPasswordReset(@PathVariable Long id) {
        userService.sendPasswordReset(id);
        return ApiResponse.success("Password reset email sent");
    }
}
