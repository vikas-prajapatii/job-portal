package com.noir.job.config;

import com.noir.job.security.HttpCookieOAuth2AuthorizationRequestRepository;
import com.noir.job.security.OAuth2SuccessHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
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

    @Value("${FRONTEND_BASE_URL:http://localhost:5173}")
    private String frontendBaseUrl;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        String cleanFrontendUrl = frontendBaseUrl.endsWith("/")
                ? frontendBaseUrl.substring(0, frontendBaseUrl.length() - 1)
                : frontendBaseUrl;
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
                            response.sendRedirect(cleanFrontendUrl + "/login?error=" + msg);
                        })
                );
        return http.build();
    }

    @Bean
    public static BeanPostProcessor oauth2RedirectUriNormalizer(Environment env) {
        // Respect explicit GOOGLE_REDIRECT_URI (Docker/cloud); otherwise rewrite :9000 -> :5000 only in local 5001 dev mode.
        String explicitRedirectUri = env.getProperty("GOOGLE_REDIRECT_URI", "").trim();
        String serverPort = env.getProperty("server.port", "5001").trim();

        return new BeanPostProcessor() {
            @Override
            public Object postProcessAfterInitialization(Object bean, String beanName) throws BeansException {
                if (bean instanceof InMemoryClientRegistrationRepository repo) {
                    List<ClientRegistration> updated = new ArrayList<>();
                    repo.forEach(reg -> {
                        if ("google".equals(reg.getRegistrationId())) {
                            if (!explicitRedirectUri.isBlank()) {
                                updated.add(ClientRegistration.withClientRegistration(reg)
                                        .redirectUri(explicitRedirectUri)
                                        .build());
                            } else if ("5001".equals(serverPort)
                                    && reg.getRedirectUri() != null
                                    && reg.getRedirectUri().contains(":9000/")) {
                                updated.add(ClientRegistration.withClientRegistration(reg)
                                        .redirectUri(reg.getRedirectUri().replace(":9000/", ":5000/"))
                                        .build());
                            } else {
                                updated.add(reg);
                            }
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
