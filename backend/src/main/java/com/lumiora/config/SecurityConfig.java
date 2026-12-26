package com.lumiora.config;

import com.lumiora.security.CustomUserDetailsService;
import com.lumiora.security.JsonSecurityErrorHandler;
import com.lumiora.security.JwtAuthenticationFilter;

import lombok.RequiredArgsConstructor;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import static com.lumiora.common.constants.RoleConstants.ACCOUNTANT;
import static com.lumiora.common.constants.RoleConstants.ADMIN;
import static com.lumiora.common.constants.RoleConstants.COUNSELOR;
import static com.lumiora.common.constants.RoleConstants.STUDENT;
import static com.lumiora.common.constants.RoleConstants.SUPER_ADMIN;
import static com.lumiora.common.constants.RoleConstants.TEAM_LEADER;
import static com.lumiora.common.constants.RoleConstants.TRAINER;
import static com.lumiora.common.constants.RoleConstants.TRAINER_QUALITY_MANAGER;

/**
 * URL-level authorization. These rules are the coarse first gate; services
 * additionally enforce organization boundaries and record ownership (for
 * example a trainer may only touch their own batches).
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    /** Everyone who may read academic records; the services narrow it down to their own. */
    private static final String[] ACADEMIC_READERS = {SUPER_ADMIN, ADMIN, TRAINER, STUDENT, COUNSELOR, ACCOUNTANT};

    private final CustomUserDetailsService userDetailsService;
    private final PasswordEncoder passwordEncoder;
    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final JsonSecurityErrorHandler securityErrorHandler;

    @Bean
    public AuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(userDetailsService);
        provider.setPasswordEncoder(passwordEncoder);
        return provider;
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {

        http
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .httpBasic(basic -> basic.disable())
                .formLogin(form -> form.disable())
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(securityErrorHandler)
                        .accessDeniedHandler(securityErrorHandler))
                .authenticationProvider(authenticationProvider())
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .authorizeHttpRequests(auth -> auth

                        // ---------------- Public ----------------
                        .requestMatchers("/error").permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers(HttpMethod.POST,
                                "/api/auth/login",
                                "/api/auth/refresh",
                                "/api/auth/forgot-password",
                                "/api/auth/reset-password").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/certificates/verify/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/webhooks/razorpay").permitAll()
                        .requestMatchers("/actuator/health", "/actuator/health/**", "/actuator/info").permitAll()
                        .requestMatchers("/v3/api-docs", "/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html")
                        .permitAll()

                        // ---------------- Account ----------------
                        .requestMatchers("/api/auth/**").authenticated()

                        // ---------------- Administration ----------------
                        .requestMatchers(HttpMethod.GET, "/api/organizations/current").authenticated()
                        .requestMatchers("/api/organizations/**").hasRole(SUPER_ADMIN)
                        .requestMatchers("/api/users/**").hasAnyRole(SUPER_ADMIN, ADMIN)
                        .requestMatchers("/api/audit-logs/**").hasAnyRole(SUPER_ADMIN, ADMIN)

                        // ---------------- Academics ----------------
                        .requestMatchers(HttpMethod.GET, "/api/courses/**").authenticated()
                        .requestMatchers("/api/courses/**").hasAnyRole(SUPER_ADMIN, ADMIN)

                        .requestMatchers(HttpMethod.GET, "/api/batches/**")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER, COUNSELOR, ACCOUNTANT, TEAM_LEADER, TRAINER_QUALITY_MANAGER)
                        .requestMatchers("/api/batches/*/trainer").hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER_QUALITY_MANAGER)
                        .requestMatchers("/api/batches/**").hasAnyRole(SUPER_ADMIN, ADMIN)

                        .requestMatchers(HttpMethod.GET, "/api/enrollments/**")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, ACCOUNTANT, COUNSELOR)
                        .requestMatchers("/api/enrollments/**").hasAnyRole(SUPER_ADMIN, ADMIN)

                        .requestMatchers("/api/attendance/**").hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER)

                        .requestMatchers(HttpMethod.POST, "/api/timetable").hasAnyRole(SUPER_ADMIN, ADMIN)
                        .requestMatchers(HttpMethod.PUT, "/api/timetable/**").hasAnyRole(SUPER_ADMIN, ADMIN)
                        .requestMatchers(HttpMethod.DELETE, "/api/timetable/**").hasAnyRole(SUPER_ADMIN, ADMIN)
                        .requestMatchers("/api/timetable/**")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER, STUDENT, COUNSELOR, ACCOUNTANT, TRAINER_QUALITY_MANAGER)

                        .requestMatchers(HttpMethod.POST, "/api/exams", "/api/results/exam/**")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER)
                        .requestMatchers(HttpMethod.PUT, "/api/exams/**", "/api/results/**")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER)
                        .requestMatchers(HttpMethod.DELETE, "/api/exams/**", "/api/results/**")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER)
                        .requestMatchers("/api/exams/**", "/api/results/**").hasAnyRole(ACADEMIC_READERS)

                        .requestMatchers(HttpMethod.POST, "/api/assignments").hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER)
                        .requestMatchers(HttpMethod.PUT, "/api/assignments/**").hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER)
                        .requestMatchers(HttpMethod.DELETE, "/api/assignments/**")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER)
                        .requestMatchers(HttpMethod.POST, "/api/assignment-submissions/**").hasRole(STUDENT)
                        .requestMatchers(HttpMethod.PUT, "/api/assignment-submissions/*/resubmit").hasRole(STUDENT)
                        .requestMatchers(HttpMethod.PUT, "/api/assignment-submissions/*/grade")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER)
                        .requestMatchers("/api/assignments/**", "/api/assignment-submissions/**")
                        .hasAnyRole(ACADEMIC_READERS)

                        .requestMatchers(HttpMethod.POST, "/api/materials").hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER)
                        .requestMatchers(HttpMethod.PUT, "/api/materials/**").hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER)
                        .requestMatchers(HttpMethod.DELETE, "/api/materials/**").hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER)
                        .requestMatchers("/api/materials/**").hasAnyRole(ACADEMIC_READERS)

                        .requestMatchers(HttpMethod.POST, "/api/certificates").hasAnyRole(SUPER_ADMIN, ADMIN)
                        .requestMatchers(HttpMethod.PUT, "/api/certificates/**").hasAnyRole(SUPER_ADMIN, ADMIN)
                        .requestMatchers(HttpMethod.DELETE, "/api/certificates/**").hasAnyRole(SUPER_ADMIN, ADMIN)
                        .requestMatchers("/api/certificates/**").hasAnyRole(ACADEMIC_READERS)

                        .requestMatchers(HttpMethod.POST, "/api/documents").hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER, STUDENT)
                        .requestMatchers(HttpMethod.PUT, "/api/documents/**").hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER)
                        .requestMatchers(HttpMethod.DELETE, "/api/documents/**").hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER)
                        .requestMatchers("/api/documents/**").hasAnyRole(ACADEMIC_READERS)

                        // ---------------- People ----------------
                        .requestMatchers("/api/students/**").hasAnyRole(SUPER_ADMIN, ADMIN, STUDENT)
                        .requestMatchers(HttpMethod.GET, "/api/trainers/**")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER, TRAINER_QUALITY_MANAGER)
                        .requestMatchers("/api/trainers/**").hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER)
                        .requestMatchers("/api/accountants/**").hasAnyRole(SUPER_ADMIN, ADMIN, ACCOUNTANT)
                        .requestMatchers(HttpMethod.GET, "/api/counselors/**")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, COUNSELOR, TEAM_LEADER)
                        .requestMatchers("/api/counselors/**").hasAnyRole(SUPER_ADMIN, ADMIN, COUNSELOR)

                        // ---------------- Admissions ----------------
                        .requestMatchers("/api/leads/assignment").hasAnyRole(SUPER_ADMIN, ADMIN, TEAM_LEADER)
                        .requestMatchers(HttpMethod.POST, "/api/leads/*/convert")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, COUNSELOR)
                        .requestMatchers(HttpMethod.DELETE, "/api/leads/**").hasAnyRole(SUPER_ADMIN, ADMIN, COUNSELOR)
                        .requestMatchers("/api/leads/**").hasAnyRole(SUPER_ADMIN, ADMIN, COUNSELOR, TEAM_LEADER)

                        // ---------------- Finance ----------------
                        .requestMatchers("/api/online-payments/**")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, ACCOUNTANT, STUDENT)
                        .requestMatchers(HttpMethod.GET, "/api/payments/*/receipt")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, ACCOUNTANT, STUDENT)
                        .requestMatchers("/api/fees/**").hasAnyRole(SUPER_ADMIN, ADMIN, ACCOUNTANT)
                        .requestMatchers("/api/payments/**").hasAnyRole(SUPER_ADMIN, ADMIN, ACCOUNTANT)

                        // ---------------- Communication ----------------
                        .requestMatchers(HttpMethod.POST, "/api/notifications", "/api/notifications/broadcast")
                        .hasAnyRole(SUPER_ADMIN, ADMIN)
                        .requestMatchers(HttpMethod.DELETE, "/api/notifications/**").hasAnyRole(SUPER_ADMIN, ADMIN)
                        .requestMatchers("/api/notifications/**").authenticated()

                        // ---------------- Insights ----------------
                        .requestMatchers("/api/dashboard/me").authenticated()
                        .requestMatchers("/api/dashboard/finance").hasAnyRole(SUPER_ADMIN, ADMIN, ACCOUNTANT)
                        .requestMatchers("/api/dashboard", "/api/dashboard/**").hasAnyRole(SUPER_ADMIN, ADMIN)
                        .requestMatchers("/api/reports/**").hasAnyRole(SUPER_ADMIN, ADMIN, ACCOUNTANT)

                        // ---------------- Performance ----------------
                        .requestMatchers("/api/activity/ping").hasRole(COUNSELOR)
                        .requestMatchers("/api/performance/counselors/*/activity")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, TEAM_LEADER, COUNSELOR)
                        .requestMatchers("/api/performance/counselors").hasAnyRole(SUPER_ADMIN, ADMIN, TEAM_LEADER)
                        .requestMatchers("/api/performance/trainers")
                        .hasAnyRole(SUPER_ADMIN, ADMIN, TRAINER_QUALITY_MANAGER)

                        .anyRequest().authenticated());

        return http.build();
    }
}
