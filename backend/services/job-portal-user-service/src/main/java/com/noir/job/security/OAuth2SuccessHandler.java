package com.noir.job.security;

import com.noir.job.common.domain.Role;
import com.noir.job.common.domain.UserStatus;
import com.noir.job.entity.Otp;
import com.noir.job.entity.User;
import com.noir.job.service.MailService;
import com.noir.job.service.OAuth2Service;
import com.noir.job.service.OtpService;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

@Component
@RequiredArgsConstructor
public class OAuth2SuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    @Value("${FRONTEND_BASE_URL:http://localhost:5173}")
    private String frontendBaseUrl;

    private final OAuth2Service oauth2Service;
    private final JwtProvider jwtProvider;
    private final OtpService otpService;
    private final MailService mailService;
    private final HttpCookieOAuth2AuthorizationRequestRepository cookieAuthorizationRequestRepository;

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication)
            throws IOException, ServletException {

        OAuth2User oauthUser = (OAuth2User) authentication.getPrincipal();
        Role requestedRole = resolveRequestedRole(request, response);
        User user = oauth2Service.saveOrUpdate(oauthUser, requestedRole);

        if (user.getStatus() == UserStatus.SUSPENDED || user.getStatus() == UserStatus.DELETED) {
            String msg = URLEncoder.encode(
                    "Your account is suspended or inactive. Please contact support.",
                    StandardCharsets.UTF_8
            );
            response.sendRedirect(baseFrontendUrl() + "/login?error=" + msg);
            return;
        }

        if (!Boolean.TRUE.equals(user.getVerified())) {
            try {
                Otp otp = otpService.generateAndSaveOtp(user);
                mailService.sendOtp(user.getEmail(), otp.getCode());
            } catch (Exception ignored) {
                // Allow redirect to OTP page even if mail rate-limited
            }
            String encodedEmail = URLEncoder.encode(user.getEmail(), StandardCharsets.UTF_8);
            response.sendRedirect(baseFrontendUrl() + "/verify-otp?email=" + encodedEmail);
            return;
        }

        UserDetails userDetails = org.springframework.security.core.userdetails.User.builder()
                .username(user.getEmail())
                .password(user.getPassword() != null ? user.getPassword() : "")
                .authorities(user.getRole().name())
                .disabled(user.getStatus() != UserStatus.ACTIVE)
                .build();

        Authentication authToken = new UsernamePasswordAuthenticationToken(
                userDetails.getUsername(), null, userDetails.getAuthorities()
        );
        SecurityContextHolder.getContext().setAuthentication(authToken);

        String accessToken = jwtProvider.generateToken(authToken, user.getId());
        String refreshToken = jwtProvider.generateRefreshToken(authToken, user.getId());

        response.sendRedirect(
                baseFrontendUrl() + "/login?token=" + accessToken + "&refreshToken=" + refreshToken
        );
    }

    private String baseFrontendUrl() {
        return frontendBaseUrl.endsWith("/")
                ? frontendBaseUrl.substring(0, frontendBaseUrl.length() - 1)
                : frontendBaseUrl;
    }

    private Role resolveRequestedRole(HttpServletRequest request, HttpServletResponse response) {
        return cookieAuthorizationRequestRepository
                .getAndClearRequestedRole(request, response)
                .filter(value -> "ROLE_EMPLOYER".equals(value) || "ROLE_JOB_SEEKER".equals(value))
                .map(Role::valueOf)
                .orElse(Role.ROLE_JOB_SEEKER);
    }
}
