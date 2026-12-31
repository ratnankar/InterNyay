package com.internyay.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.internyay.security.JwtAuthFilter;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;
import java.util.Map;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;
    private final RateLimitFilter rateLimitFilter;
    private final DuplicateSubmitFilter duplicateSubmitFilter;
    private final InFlightFilter inFlightFilter;
    private final ObjectMapper objectMapper;

    @Value("${internyay.cors.allowed-origins}")
    private String[] allowedOrigins;

    @Bean
    public org.springframework.boot.web.servlet.FilterRegistrationBean<InFlightFilter> inFlightFilterRegistration(InFlightFilter filter) {
        org.springframework.boot.web.servlet.FilterRegistrationBean<InFlightFilter> reg =
                new org.springframework.boot.web.servlet.FilterRegistrationBean<>(filter);
        reg.setEnabled(false);
        return reg;
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {

        http
                .csrf(csrf -> csrf.disable())

                .cors(cors -> cors.configurationSource(corsConfigurationSource()))

                .sessionManagement(sm ->
                        sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))

                .headers(headers -> headers
                        .frameOptions(frame -> frame.deny())
                        .contentTypeOptions(Customizer.withDefaults())
                        .httpStrictTransportSecurity(hsts -> hsts
                                .includeSubDomains(true)
                                .maxAgeInSeconds(31536000))
                        .referrerPolicy(referrer -> referrer
                                .policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                )

                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint((request, response, authException) ->
                                writeJsonError(response, HttpStatus.UNAUTHORIZED,
                                        "Authentication required"))
                        .accessDeniedHandler((request, response, accessDeniedException) ->
                                writeJsonError(response, HttpStatus.FORBIDDEN,
                                        "You do not have permission to do that"))
                )

                .authorizeHttpRequests(auth -> auth

                        .dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ASYNC).permitAll()

                        .requestMatchers("/api/auth/login", "/api/auth/register",
                                "/api/auth/register/send-otp", "/api/auth/register/verify-otp",
                                "/api/auth/google/login", "/api/auth/google/register",
                                "/api/auth/forgot-password/send-otp", "/api/auth/forgot-password/reset").permitAll()

                        .requestMatchers(HttpMethod.POST, "/api/public/contact").permitAll()

                        .requestMatchers(HttpMethod.GET, "/api/public/plans", "/api/public/options").permitAll()

                        .requestMatchers(HttpMethod.GET, "/api/whatsapp/webhook").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/whatsapp/webhook").permitAll()

                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                        .requestMatchers(HttpMethod.POST, "/api/admin/setup").permitAll()

                        .requestMatchers("/api/admin/**").hasRole("ADMIN")

                        .requestMatchers(HttpMethod.GET, "/api/court-calendar/**").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/court-calendar/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/court-calendar/**").hasRole("ADMIN")

                        .requestMatchers(HttpMethod.POST, "/api/legal-forms/upload").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/legal-forms/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/legal-forms/**").hasRole("ADMIN")

                        .requestMatchers(HttpMethod.POST, "/api/notifications/*/dismiss").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/notifications/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/notifications/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/notifications/**").hasRole("ADMIN")

                        .requestMatchers(HttpMethod.POST, "/api/holidays/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/holidays/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/holidays/**").hasRole("ADMIN")

                        .requestMatchers(HttpMethod.POST, "/api/quick-access/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/quick-access/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/quick-access/**").hasRole("ADMIN")

                        .anyRequest().authenticated()
                )

                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)

                .addFilterAfter(duplicateSubmitFilter, JwtAuthFilter.class)

                .addFilterAfter(inFlightFilter, DuplicateSubmitFilter.class)

                .addFilterBefore(rateLimitFilter, JwtAuthFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {

        CorsConfiguration config = new CorsConfiguration();

        config.setAllowedOrigins(Arrays.asList(allowedOrigins));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setExposedHeaders(List.of("Content-Disposition", "X-Refreshed-Token"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);

        return source;
    }

    private void writeJsonError(HttpServletResponse response, HttpStatus status, String message)
            throws java.io.IOException {

        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(response.getWriter(), Map.of("message", message));
    }
}
