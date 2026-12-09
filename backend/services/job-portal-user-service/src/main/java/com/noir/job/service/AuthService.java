package com.noir.job.service;

import com.noir.job.common.dto.response.AuthResponse;
import com.noir.job.dto.request.SignupRequest;
import com.noir.job.common.dto.request.LoginRequest;
import com.noir.job.dto.request.ForgotPasswordRequest;
import com.noir.job.dto.request.ResetPasswordRequest;
import com.noir.job.dto.request.VerifyOtpRequest;
import com.noir.job.dto.request.ResendOtpRequest;
import com.noir.job.dto.request.RefreshTokenRequest;
import com.noir.job.dto.response.ApiResponse;

public interface AuthService {

    AuthResponse signup(SignupRequest req);

    AuthResponse login(LoginRequest req);

    ApiResponse<String> forgotPassword(ForgotPasswordRequest req);

    ApiResponse<String> resetPassword(ResetPasswordRequest req);

    AuthResponse verifyOtp(VerifyOtpRequest req);

    ApiResponse<String> resendOtp(ResendOtpRequest req);

    AuthResponse refreshToken(RefreshTokenRequest req);
}
