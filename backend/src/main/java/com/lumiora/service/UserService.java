package com.lumiora.service;

import com.lumiora.dto.response.PageResponse;
import com.lumiora.dto.user.UserCreateRequest;
import com.lumiora.dto.user.UserResponse;
import com.lumiora.dto.user.UserUpdateRequest;
import com.lumiora.entity.auth.User;
import com.lumiora.entity.auth.UserStatus;

import org.springframework.data.domain.Pageable;

import java.util.Optional;

public interface UserService {

    // ---------------- Basic persistence (used by bootstrap code) ----------------

    User save(User user);

    boolean existsByEmail(String email);

    Optional<User> findByEmail(String email);

    // ---------------- User administration ----------------

    UserResponse create(UserCreateRequest request);

    PageResponse<UserResponse> search(
            Long organizationId, String role, UserStatus status, String search, Pageable pageable);

    UserResponse get(Long id);

    UserResponse update(Long id, UserUpdateRequest request);

    void setStatus(Long id, UserStatus status);

    void unlock(Long id);

    void setPassword(Long id, String newPassword);

    void sendPasswordReset(Long id);

    /**
     * Loads a user of the given role that the caller may manage (same
     * organization unless SUPER_ADMIN). Used by the trainer/student/
     * accountant/counselor modules.
     */
    User requireManagedUser(Long id, String expectedRole);

    /**
     * Applies a partial name/phone change (null fields unchanged), checking
     * phone uniqueness. Used by the people modules.
     */
    User updateBasicInfo(User user, com.lumiora.auth.dto.UpdateProfileRequest request);

    /** Validates a user id as an active member of the organization with the given role. */
    User requireActiveMember(Long userId, Long organizationId, String expectedRole);
}
