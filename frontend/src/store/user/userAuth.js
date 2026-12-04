import { createSlice } from "@reduxjs/toolkit"
import {
  loginUser,
  registerUser,
  verifyOtp,
  resendOtp,
  fetchCurrentUser,
  updateProfile,
  forgotPassword,
  resetPassword,
} from "./userThunk"

const initialState = {
  user: null,
  token: localStorage.getItem("accessToken") || null,
  isAuthenticated: false,
  authStatus: "idle", // 'idle' | 'loading' | 'authenticated' | 'unauthenticated'
  isLoading: false,
  profileSaving: false,
  profileError: null,
  error: null,
  unverifiedEmail: null,
  pendingVerificationEmail: null,
  pendingVerificationRole: null,
  forgotPasswordSuccess: false,
  resetPasswordSuccess: false,
}

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    logout: (state) => {
      state.user = null
      state.token = null
      state.isAuthenticated = false
      state.authStatus = "unauthenticated"
      state.error = null
      state.unverifiedEmail = null
      state.pendingVerificationEmail = null
      state.pendingVerificationRole = null
      localStorage.removeItem("accessToken")
    },
    resetError: (state) => {
      state.error = null
      state.unverifiedEmail = null
    },
    clearPendingVerification: (state) => {
      state.pendingVerificationEmail = null
      state.pendingVerificationRole = null
    },
    resetForgotPasswordSuccess: (state) => {
      state.forgotPasswordSuccess = false
    },
    resetResetPasswordSuccess: (state) => {
      state.resetPasswordSuccess = false
    },
  },
  extraReducers: (builder) => {
    // Login User
    builder
      .addCase(loginUser.pending, (state) => {
        state.isLoading = true
        state.authStatus = "loading"
        state.error = null
        state.unverifiedEmail = null
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.isLoading = false
        state.isAuthenticated = true
        state.authStatus = "authenticated"
        state.user = action.payload.user
        state.token = action.payload.jwt
        state.error = null
        state.unverifiedEmail = null
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.isLoading = false
        state.authStatus = "unauthenticated"
        const payload = action.payload
        state.error =
          typeof payload === "string"
            ? payload
            : payload?.message || "Login failed. Please try again."
        state.unverifiedEmail =
          payload && typeof payload === "object" && payload.code === "EMAIL_NOT_VERIFIED"
            ? payload.email
            : null
      })

    // Register User (OTP verification required when jwt is omitted)
    builder
      .addCase(registerUser.pending, (state) => {
        state.isLoading = true
        state.error = null
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.isLoading = false
        state.error = null
        if (action.payload?.jwt) {
          state.isAuthenticated = true
          state.authStatus = "authenticated"
          state.user = action.payload.user
          state.token = action.payload.jwt
          state.pendingVerificationEmail = null
          state.pendingVerificationRole = null
        } else {
          state.isAuthenticated = false
          state.authStatus = "unauthenticated"
          state.user = null
          state.token = null
          state.pendingVerificationEmail = action.payload?.user?.email || null
          state.pendingVerificationRole = action.payload?.user?.role || null
        }
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.isLoading = false
        state.authStatus = "unauthenticated"
        state.error = action.payload
      })

    // Verify OTP
    builder
      .addCase(verifyOtp.pending, (state) => {
        state.isLoading = true
        state.error = null
      })
      .addCase(verifyOtp.fulfilled, (state, action) => {
        state.isLoading = false
        state.error = null
        state.unverifiedEmail = null
        if (action.payload?.jwt) {
          state.isAuthenticated = true
          state.authStatus = "authenticated"
          state.user = action.payload.user
          state.token = action.payload.jwt
          state.pendingVerificationEmail = null
          state.pendingVerificationRole = null
        }
      })
      .addCase(verifyOtp.rejected, (state, action) => {
        state.isLoading = false
        state.error = action.payload
      })

    // Resend OTP
    builder
      .addCase(resendOtp.pending, (state) => {
        state.error = null
      })
      .addCase(resendOtp.rejected, (state, action) => {
        state.error = action.payload
      })

    // Fetch Current User
    builder
      .addCase(fetchCurrentUser.pending, (state) => {
        state.isLoading = true
        state.authStatus = "loading"
        state.error = null
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.isLoading = false
        state.isAuthenticated = true
        state.authStatus = "authenticated"
        state.user = action.payload
        state.error = null
      })
      .addCase(fetchCurrentUser.rejected, (state, action) => {
        state.isLoading = false
        state.isAuthenticated = false
        state.authStatus = "unauthenticated"
        state.user = null
        state.token = null
        localStorage.removeItem("accessToken")
        state.error = action.payload
      })

    // Update Profile
    builder
      .addCase(updateProfile.pending, (state) => {
        state.profileSaving = true
        state.profileError = null
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.profileSaving = false
        state.user = action.payload
        state.profileError = null
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.profileSaving = false
        state.profileError = action.payload
      })

    // Forgot Password
    builder
      .addCase(forgotPassword.pending, (state) => {
        state.isLoading = true
        state.error = null
        state.forgotPasswordSuccess = false
      })
      .addCase(forgotPassword.fulfilled, (state) => {
        state.isLoading = false
        state.forgotPasswordSuccess = true
        state.error = null
      })
      .addCase(forgotPassword.rejected, (state, action) => {
        state.isLoading = false
        state.error = action.payload
        state.forgotPasswordSuccess = false
      })

    // Reset Password
    builder
      .addCase(resetPassword.pending, (state) => {
        state.isLoading = true
        state.error = null
        state.resetPasswordSuccess = false
      })
      .addCase(resetPassword.fulfilled, (state) => {
        state.isLoading = false
        state.resetPasswordSuccess = true
        state.error = null
      })
      .addCase(resetPassword.rejected, (state, action) => {
        state.isLoading = false
        state.error = action.payload
        state.resetPasswordSuccess = false
      })
  },
})

export const {
  logout,
  resetError,
  clearPendingVerification,
  resetForgotPasswordSuccess,
  resetResetPasswordSuccess,
} = authSlice.actions

export default authSlice.reducer
