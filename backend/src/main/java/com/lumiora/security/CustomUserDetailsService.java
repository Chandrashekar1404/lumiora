package com.lumiora.security;

import com.lumiora.repository.UserRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    /**
     * Inactive users, users of inactive organizations and temporarily locked
     * users are returned with the matching flags so Spring Security raises
     * DisabledException / LockedException instead of a generic failure.
     */
    @Override
    @Transactional(readOnly = true, noRollbackFor = UsernameNotFoundException.class)
    public AuthenticatedUser loadUserByUsername(String email) throws UsernameNotFoundException {
        return userRepository.findWithOrganizationByEmail(email)
                .map(AuthenticatedUser::new)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
    }
}
