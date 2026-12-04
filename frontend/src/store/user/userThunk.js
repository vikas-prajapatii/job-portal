import { createAsyncThunk } from "@reduxjs/toolkit";
import api from "../api";

// Login User
export const loginUser = createAsyncThunk(
  "auth/login",
  async (credentials, { rejectWithValue }) => {
    try {
      const response = await api.post("/auth/login", credentials);

      // Store token in localStorage only if present
      if (response.data?.jwt) {
        localStorage.setItem("accessToken", response.data.jwt);
      }
      return response.data;
    } catch (error) {
      return rejectWithValue({
        message: error.response?.data?.message || "Login failed. Please try again.",
        code: error.response?.data?.data?.code || null,
        email: error.response?.data?.data?.email || credentials?.email || null,
      });
    }
  }
);

// Register User (creates inactive user & sends verification OTP - no JWT issued until verified)
export const registerUser = createAsyncThunk(
  "auth/register",
  async (userData, { rejectWithValue }) => {
    try {
      const response = await api.post("/auth/signup", userData);

      if (response.data?.jwt) {
        localStorage.setItem("accessToken", response.data.jwt);
      }

      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
          "Registration failed. Please try again."
      );
    }
  }
);

// Verify Email OTP and activate account
export const verifyOtp = createAsyncThunk(
  "auth/verifyOtp",
  async ({ email, otp }, { rejectWithValue }) => {
    try {
      const response = await api.post("/auth/verify-otp", { email, otp });
      if (response.data?.jwt) {
        localStorage.setItem("accessToken", response.data.jwt);
      }
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
          "Invalid or expired OTP. Please try again."
      );
    }
  }
);

// Resend Verification OTP
export const resendOtp = createAsyncThunk(
  "auth/resendOtp",
  async (email, { rejectWithValue }) => {
    try {
      const response = await api.post("/auth/resend-otp", { email });
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
          "Could not resend OTP. Please try again shortly."
      );
    }
  }
);

// Fetch Current User Profile
export const fetchCurrentUser = createAsyncThunk(
  "auth/fetchCurrentUser",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get("/api/users/profile");
      console.log("Fetched user profile:", response.data);
      return response.data;
    } catch (error) {
      console.log("Fetch user profile error:", error.response?.data);
      return rejectWithValue(
        error.response?.data?.message || "Failed to fetch user profile."
      );
    }
  }
);

// Forgot Password
export const forgotPassword = createAsyncThunk(
  "auth/forgotPassword",
  async (email, { rejectWithValue }) => {
    try {
      const response = await api.post("/auth/forgot-password", { email });
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to send reset link."
      );
    }
  }
);

// Update Profile (PUT /api/users/profile)
// Payload: { fullName, phone, profileImage }
export const updateProfile = createAsyncThunk(
  "auth/updateProfile",
  async (data, { rejectWithValue }) => {
    try {
      const { data: res } = await api.put("/api/users/profile", data)
      return res
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || "Failed to update profile")
    }
  }
)

// Reset Password
export const resetPassword = createAsyncThunk(
  "auth/resetPassword",
  async ({ token, password }, { rejectWithValue }) => {
    try {
      const response = await api.post("/auth/reset-password", {
        token,
        password,
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to reset password."
      );
    }
  }
);
