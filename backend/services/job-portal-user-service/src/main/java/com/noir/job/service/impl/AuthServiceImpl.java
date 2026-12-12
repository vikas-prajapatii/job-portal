package com.noir.job.service.impl;

import com.noir.job.common.domain.AuthProvider;
import com.noir.job.common.domain.Role;
import com.noir.job.common.domain.UserStatus;
import com.noir.job.common.dto.request.LoginRequest;
import com.noir.job.common.dto.response.AuthResponse;
import com.noir.job.dto.request.SignupRequest;
import com.noir.job.dto.request.ForgotPasswordRequest;
import com.noir.job.dto.request.ResetPasswordRequest;
import com.noir.job.dto.request.VerifyOtpRequest;
import com.noir.job.dto.request.ResendOtpRequest;
import com.noir.job.dto.request.RefreshTokenRequest;
import com.noir.job.dto.response.ApiResponse;
import com.noir.job.entity.Otp;
import com.noir.job.entity.User;
import com.noir.job.exception.AccountAccessException;
import com.noir.job.exception.AccountNotVerifiedException;
import com.noir.job.exception.InvalidCredentialsException;
import com.noir.job.exception.InvalidTokenException;
import com.noir.job.exception.UserAlreadyExistsException;
import com.noir.job.exception.UserNotFoundException;
import com.noir.job.mapper.UserMapper;
import com.noir.job.repository.UserRepository;
import com.noir.job.security.CustomUserDetailsService;
import com.noir.job.security.JwtProvider;
import com.noir.job.service.AuthService;
import com.noir.job.service.MailService;
import com.noir.job.service.OtpService;
import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtProvider jwtProvider;
    private final CustomUserDetailsService customUserDetailsService;
    private final OtpService otpService;
    private final MailService mailService;

    @Value("${FRONTEND_BASE_URL:http://localhost:5173}")
    private String frontendBaseUrl;

    @Override
    @Transactional
    public AuthResponse signup(SignupRequest req) {
        String normalizedEmail = req.getEmail().trim().toLowerCase();

        if (req.getRole() == Role.ROLE_ADMIN) {
            throw new AccountAccessException("Cannot self-register as ROLE_ADMIN");
        }

        User existing = userRepository.findByEmail(normalizedEmail);
        if (existing != null && existing.getStatus() != UserStatus.DELETED) {
            if (Boolean.TRUE.equals(existing.getVerified())) {
                throw new UserAlreadyExistsException("User already exists with email: " + normalizedEmail);
            }
        }

        User user = (existing != null && existing.getStatus() != UserStatus.DELETED) ? existing : new User();
        user.setFullName(req.getFullName().trim());
        user.setEmail(normalizedEmail);
        user.setPassword(passwordEncoder.encode(req.getPassword()));
        user.setPhone(req.getPhone());
        user.setRole(req.getRole());
        user.setAuthProvider(AuthProvider.LOCAL);
        user.setVerified(false);
        user.setStatus(UserStatus.INACTIVE);

        User savedUser = userRepository.save(user);

        // Require email OTP delivery before account activation
        Otp otp = otpService.generateAndSaveOtp(savedUser);
        mailService.sendOtp(savedUser.getEmail(), otp.getCode());

        AuthResponse response = new AuthResponse();
        response.setTitle("Verify your email");
        response.setMessage("Verification OTP sent to " + savedUser.getEmail() + ". Please verify to activate your account.");
        response.setUser(UserMapper.toDTO(savedUser));
        return response;
    }

    @Override
    public AuthResponse login(LoginRequest req) {
        User user = authenticate(req.getEmail(), req.getPassword());
        Authentication authentication = new UsernamePasswordAuthenticationToken(
                user.getEmail(),
                null,
                Collections.singletonList(new SimpleGrantedAuthority(user.getRole().name()))
        );
        SecurityContextHolder.getContext().setAuthentication(authentication);

        String token = jwtProvider.generateToken(authentication, user.getId());
        String refreshToken = jwtProvider.generateRefreshToken(authentication, user.getId());

        user.setLastLogin(LocalDateTime.now());
        userRepository.save(user);

        AuthResponse response = new AuthResponse();
        response.setTitle("Login successful");
        response.setMessage("Welcome back, " + user.getFullName());
        response.setJwt(token);
        response.setRefreshToken(refreshToken);
        response.setUser(UserMapper.toDTO(user));
        return response;
    }

    @Override
    @Transactional
    public ApiResponse<String> forgotPassword(ForgotPasswordRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmail(normalizedEmail);
        if (user == null || user.getStatus() == UserStatus.DELETED) {
            throw new UserNotFoundException("User doesn't exist");
        }
        if (user.getPassword() == null || user.getPassword().isBlank()) {
            throw new AccountAccessException("This account uses Google Sign-In and does not have a local password.");
        }

        String token = UUID.randomUUID().toString();
        user.setResetToken(token);
        user.setResetTokenExpiry(LocalDateTime.now().plusMinutes(15));
        userRepository.save(user);

        String cleanBaseUrl = frontendBaseUrl.endsWith("/")
                ? frontendBaseUrl.substring(0, frontendBaseUrl.length() - 1)
                : frontendBaseUrl;
        String resetLink = cleanBaseUrl + "/reset-password?token=" + token;
        mailService.sendPasswordResetLink(user.getEmail(), resetLink);

        return ApiResponse.<String>builder()
                .success(true)
                .message("Password reset link sent to your email")
                .data("Reset email sent")
                .build();
    }

    @Override
    @Transactional
    public ApiResponse<String> resetPassword(ResetPasswordRequest request) {
        User user = userRepository.findByResetToken(request.getToken())
                .orElseThrow(() -> new InvalidTokenException("Invalid or expired reset token"));

        if (user.getResetTokenExpiry() == null || user.getResetTokenExpiry().isBefore(LocalDateTime.now())) {
            throw new InvalidTokenException("Reset token has expired");
        }

        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setResetToken(null);
        user.setResetTokenExpiry(null);
        userRepository.save(user);

        return ApiResponse.<String>builder()
                .success(true)
                .message("Password reset successfully")
                .data("Password updated")
                .build();
    }

    @Override
    @Transactional
    public AuthResponse verifyOtp(VerifyOtpRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        otpService.verifyOtp(normalizedEmail, request.getOtp());

        User user = userRepository.findByEmail(normalizedEmail);
        if (user == null || user.getStatus() == UserStatus.DELETED) {
            throw new UserNotFoundException("User doesn't exist");
        }

        UserDetails userDetails = customUserDetailsService.loadUserByUsername(user.getEmail());
        Authentication authentication = new UsernamePasswordAuthenticationToken(
                user.getEmail(), null, userDetails.getAuthorities()
        );
        SecurityContextHolder.getContext().setAuthentication(authentication);

        String jwt = jwtProvider.generateToken(authentication, user.getId());
        String refreshToken = jwtProvider.generateRefreshToken(authentication, user.getId());

        AuthResponse response = new AuthResponse();
        response.setTitle("Account verified");
        response.setMessage("Email verified successfully. Welcome to NoirHire AI!");
        response.setJwt(jwt);
        response.setRefreshToken(refreshToken);
        response.setUser(UserMapper.toDTO(user));
        return response;
    }

    @Override
    @Transactional
    public ApiResponse<String> resendOtp(ResendOtpRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmail(normalizedEmail);
        if (user == null || user.getStatus() == UserStatus.DELETED) {
            throw new UserNotFoundException("User doesn't exist");
        }
        if (Boolean.TRUE.equals(user.getVerified())) {
            throw new AccountAccessException("Email is already verified. Please sign in.");
        }

        Otp otp = otpService.generateAndSaveOtpWithCooldown(user, 30);
        mailService.sendOtp(user.getEmail(), otp.getCode());

        return ApiResponse.<String>builder()
                .success(true)
                .message("A new 6-digit verification OTP has been sent to " + user.getEmail())
                .data("OTP resent")
                .build();
    }

    @Override
    public AuthResponse refreshToken(RefreshTokenRequest request) {
        String email;
        try {
            email = jwtProvider.extractEmail(request.getRefreshToken());
        } catch (JwtException | IllegalArgumentException ex) {
            throw new InvalidTokenException("Invalid or expired refresh token");
        }

        UserDetails userDetails;
        try {
            userDetails = customUserDetailsService.loadUserByUsername(email);
        } catch (UsernameNotFoundException ex) {
            throw new UserNotFoundException("User doesn't exist");
        }

        if (!jwtProvider.isTokenValid(request.getRefreshToken(), userDetails)) {
            throw new InvalidTokenException("Invalid or expired refresh token");
        }

        User user = userRepository.findByEmail(email);
        if (user == null || user.getStatus() == UserStatus.DELETED) {
            throw new UserNotFoundException("User doesn't exist");
        }

        Authentication authentication = new UsernamePasswordAuthenticationToken(
                userDetails.getUsername(), null, userDetails.getAuthorities()
        );

        String accessToken = jwtProvider.generateToken(authentication, user.getId());

        AuthResponse response = new AuthResponse();
        response.setJwt(accessToken);
        response.setRefreshToken(request.getRefreshToken());
        response.setUser(UserMapper.toDTO(user));
        return response;
    }

    private User authenticate(String email, String password) {
        String normalizedEmail = email == null ? "" : email.trim().toLowerCase();
        User user = userRepository.findByEmail(normalizedEmail);
        if (user == null || user.getStatus() == UserStatus.DELETED) {
            throw new UserNotFoundException("User doesn't exist");
        }
        if (user.getPassword() == null || user.getPassword().isBlank()) {
            throw new InvalidCredentialsException("This account uses Google Sign-In. Please sign in with Google");
        }
        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new InvalidCredentialsException("Your credentials are wrong");
        }
        if (!Boolean.TRUE.equals(user.getVerified())) {
            if (!otpService.hasRecentOtp(user, 30)) {
                Otp otp = otpService.generateAndSaveOtp(user);
                mailService.sendOtp(user.getEmail(), otp.getCode());
            }
            throw new AccountNotVerifiedException(
                    user.getEmail(),
                    "Your email is not verified yet. Please enter the 6-digit OTP sent to " + user.getEmail()
            );
        }
        if (user.getStatus() == UserStatus.SUSPENDED) {
            throw new AccountAccessException("Your account is suspended. Please contact support");
        }
        if (user.getStatus() == UserStatus.INACTIVE) {
            throw new AccountAccessException("Your account is inactive. Please verify your email or contact support");
        }
        return user;
    }
}
