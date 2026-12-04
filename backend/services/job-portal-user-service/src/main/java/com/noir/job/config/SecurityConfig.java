package com.noir.job.config;

import com.noir.job.security.HttpCookieOAuth2AuthorizationRequestRepository;
import com.noir.job.security.OAuth2SuccessHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.web.SecurityFilterChain;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final OAuth2SuccessHandler oAuth2SuccessHandler;
    private final HttpCookieOAuth2AuthorizationRequestRepository cookieAuthorizationRequestRepository;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session ->
                        session.sessionCreationPolicy(
                                SessionCreationPolicy.IF_REQUIRED))
                .authorizeHttpRequests(auth -> auth
                        .anyRequest().permitAll()
                )
                .oauth2Login(oauth -> oauth
                        .authorizationEndpoint(authorization -> authorization
                                .authorizationRequestRepository(cookieAuthorizationRequestRepository)
                        )
                        .successHandler(oAuth2SuccessHandler)
                        .failureHandler((request, response, exception) -> {
                            String msg = URLEncoder.encode(
                                    "Google Sign-In failed: " + exception.getMessage(),
                                    StandardCharsets.UTF_8
                            );
                            response.sendRedirect("http://localhost:5173/login?error=" + msg);
                        })
                );
        return http.build();
    }

    @Bean
    public static BeanPostProcessor oauth2RedirectUriNormalizer() {
        // Ensure Google OAuth redirect URI targets API Gateway (:5000) even when remote Config Server still holds :9000.
        return new BeanPostProcessor() {
            @Override
            public Object postProcessAfterInitialization(Object bean, String beanName) throws BeansException {
                if (bean instanceof InMemoryClientRegistrationRepository repo) {
                    List<ClientRegistration> updated = new ArrayList<>();
                    repo.forEach(reg -> {
                        if ("google".equals(reg.getRegistrationId())
                                && reg.getRedirectUri() != null
                                && reg.getRedirectUri().contains(":9000/")) {
                            updated.add(ClientRegistration.withClientRegistration(reg)
                                    .redirectUri(reg.getRedirectUri().replace(":9000/", ":5000/"))
                                    .build());
                        } else {
                            updated.add(reg);
                        }
                    });
                    return new InMemoryClientRegistrationRepository(updated);
                }
                return bean;
            }
        };
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
