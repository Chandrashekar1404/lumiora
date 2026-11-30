package com.lumiora.security;

import io.jsonwebtoken.Claims;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import lombok.RequiredArgsConstructor;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Optional;

/**
 * Authenticates requests carrying a Bearer access token. Invalid tokens, and
 * tokens of users who were deactivated, locked or changed their password after
 * the token was issued, simply leave the request unauthenticated; the entry
 * point then answers 401.
 */
@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtService jwtService;
    private final CustomUserDetailsService userDetailsService;

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String header = request.getHeader("Authorization");

        if (header != null
                && header.startsWith(BEARER_PREFIX)
                && SecurityContextHolder.getContext().getAuthentication() == null) {

            String token = header.substring(BEARER_PREFIX.length()).trim();
            jwtService.parseAccessToken(token)
                    .flatMap(this::loadActiveUser)
                    .ifPresent(user -> {
                        UsernamePasswordAuthenticationToken authentication =
                                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities());
                        authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                        SecurityContextHolder.getContext().setAuthentication(authentication);
                    });
        }

        filterChain.doFilter(request, response);
    }

    private Optional<AuthenticatedUser> loadActiveUser(Claims claims) {
        try {
            AuthenticatedUser user = userDetailsService.loadUserByUsername(claims.getSubject());

            if (!user.isEnabled() || !user.isAccountNonLocked()) {
                return Optional.empty();
            }
            if (claims.getIssuedAt() != null
                    && user.isTokenIssuedBeforePasswordChange(claims.getIssuedAt().toInstant().getEpochSecond())) {
                return Optional.empty();
            }
            return Optional.of(user);

        } catch (UsernameNotFoundException exception) {
            return Optional.empty();
        }
    }
}
