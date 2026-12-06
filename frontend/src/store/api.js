import axios from "axios"

// Base URL - Update this with your actual backend URL
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:9000"

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
})

// Request interceptor - Attach JWT token to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("accessToken")
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    if (config.data instanceof FormData) {
      if (typeof config.headers.delete === "function") {
        config.headers.delete("Content-Type")
      } else {
        delete config.headers["Content-Type"]
      }
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor - Handle 401 errors gracefully
api.interceptors.response.use(
  (response) => {
    return response
  },
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid - clear auth data
      localStorage.removeItem("accessToken")

      // Redirect to login page if not already on a public auth route
      const authRoutes = [
        "/login",
        "/register",
        "/verify-otp",
        "/forgot-password",
        "/reset-password",
      ]
      if (!authRoutes.includes(window.location.pathname)) {
        window.location.href = "/login"
      }
    }
    return Promise.reject(error)
  }
)

export default api
