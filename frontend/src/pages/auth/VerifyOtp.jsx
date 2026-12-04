import { useEffect, useRef, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { useDispatch, useSelector } from "react-redux"
import { toast } from "sonner"

import AuthLayout from "../../components/auth/AuthLayout"
import { Button } from "../../components/ui/button"
import {
  ArrowLeft,
  KeyRound,
  AlertCircle,
  Loader2,
  CheckCircle2,
  RefreshCw,
  Mail,
  Check,
  Building2,
  Users,
} from "lucide-react"
import { verifyOtp, resendOtp } from "../../store/user/userThunk"
import { resetError } from "../../store/user/userAuth"
import { getRoleBasedRedirect } from "../../utils/roleRedirect"
import { cn } from "../../lib/utils"

const OTP_LENGTH = 6
const RESEND_COOLDOWN_SECONDS = 45

export default function VerifyOtp() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { pendingVerificationEmail, pendingVerificationRole, isLoading, error } =
    useSelector((state) => state.auth)

  const email = searchParams.get("email") || pendingVerificationEmail || ""
  const roleHint = searchParams.get("role") || pendingVerificationRole || ""

  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(""))
  const [localError, setLocalError] = useState(null)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(30)
  const [successUser, setSuccessUser] = useState(null)
  const inputRefs = useRef([])

  useEffect(() => {
    inputRefs.current[0]?.focus()
    return () => {
      dispatch(resetError())
    }
  }, [dispatch])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [cooldown])

  const handleDigitChange = (index, value) => {
    const cleaned = value.replace(/\D/g, "")
    if (!cleaned) {
      const next = [...digits]
      next[index] = ""
      setDigits(next)
      return
    }

    // Handle typing or single-paste inside an input
    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, OTP_LENGTH).split("")
      const next = Array(OTP_LENGTH).fill("")
      pasted.forEach((ch, idx) => {
        next[idx] = ch
      })
      setDigits(next)
      const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1)
      inputRefs.current[focusIdx]?.focus()
      return
    }

    const next = [...digits]
    next[index] = cleaned
    setDigits(next)
    setLocalError(null)
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace") {
      if (!digits[index] && index > 0) {
        const next = [...digits]
        next[index - 1] = ""
        setDigits(next)
        inputRefs.current[index - 1]?.focus()
      } else {
        const next = [...digits]
        next[index] = ""
        setDigits(next)
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus()
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handlePaste = (e) => {
    e.preventDefault()
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH)
    if (!pasted) return
    const next = Array(OTP_LENGTH).fill("")
    pasted.split("").forEach((ch, idx) => {
      next[idx] = ch
    })
    setDigits(next)
    setLocalError(null)
    const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1)
    inputRefs.current[focusIdx]?.focus()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email) {
      setLocalError("Email address is missing. Please register or sign in again.")
      return
    }

    const otpCode = digits.join("")
    if (otpCode.length !== OTP_LENGTH) {
      setLocalError("Please enter the complete 6-digit verification code.")
      return
    }

    setLocalError(null)
    try {
      const response = await dispatch(verifyOtp({ email, otp: otpCode })).unwrap()
      if (response?.jwt) {
        setSuccessUser(response.user)
        toast.success("Email verified! Account activated.")
        const target = getRoleBasedRedirect(response.user?.role || roleHint)
        setTimeout(() => {
          navigate(target, { replace: true })
        }, 1200)
      } else {
        setLocalError("Verification succeeded, please sign in to continue.")
      }
    } catch (errMsg) {
      setLocalError(
        typeof errMsg === "string"
          ? errMsg
          : "Invalid or expired OTP. Please try again."
      )
    }
  }

  const handleResend = async () => {
    if (!email || cooldown > 0 || resending) return
    setResending(true)
    setLocalError(null)
    try {
      const res = await dispatch(resendOtp(email)).unwrap()
      toast.success(res?.message || "A new verification code has been sent!")
      setCooldown(RESEND_COOLDOWN_SECONDS)
      setDigits(Array(OTP_LENGTH).fill(""))
      inputRefs.current[0]?.focus()
    } catch (errMsg) {
      const msg =
        typeof errMsg === "string"
          ? errMsg
          : "Could not resend OTP. Please try again."
      setLocalError(msg)
      toast.error(msg)
    } finally {
      setResending(false)
    }
  }

  const displayError = localError || error
  const isEmployer = (successUser?.role || roleHint) === "ROLE_EMPLOYER"

  return (
    <AuthLayout
      title="Verify your email"
      description="Enter the 6-digit code we sent to activate your account"
      footerText="Already verified?"
      footerLink="/login"
      footerLinkText="Sign in"
    >
      {!successUser ? (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 2-Step Indicator */}
          <div className="flex items-center justify-center gap-2 text-xs">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
              <Check className="w-3.5 h-3.5" />
              Account Details
            </div>
            <div className="w-6 h-px bg-brand/40" />
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand/10 text-brand font-semibold">
              <span className="w-4 h-4 rounded-full bg-brand text-white flex items-center justify-center text-[10px]">
                2
              </span>
              Verify Email OTP
            </div>
          </div>

          {/* Target Email & Role Banner */}
          <div className="flex items-start gap-3 p-4 bg-brand/5 border border-brand/20 rounded-xl">
            <div className="flex-shrink-0">
              <div className="w-10 h-10 rounded-full bg-brand/10 flex items-center justify-center">
                <Mail className="h-5 w-5 text-brand" />
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-sm font-semibold text-slate-900">Check your inbox</p>
                {roleHint && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white border border-brand/20 text-brand">
                    {isEmployer ? (
                      <>
                        <Building2 className="h-3 w-3" /> Company / Employer
                      </>
                    ) : (
                      <>
                        <Users className="h-3 w-3" /> Job Seeker
                      </>
                    )}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 mt-1 break-all">
                We sent a 6-digit verification OTP to{" "}
                <span className="font-semibold text-slate-900">
                  {email || "your email address"}
                </span>
                . It expires in 5 minutes.
              </p>
            </div>
          </div>

          {/* Error Alert */}
          {displayError && (
            <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg animate-in slide-in-from-top-2">
              <div className="flex-shrink-0">
                <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center">
                  <AlertCircle className="h-5 w-5 text-red-600" />
                </div>
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-red-900">Verification Failed</p>
                <p className="text-sm text-red-700 mt-0.5">{displayError}</p>
              </div>
            </div>
          )}

          {/* 6-Digit OTP Boxes */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                <KeyRound className="h-4 w-4 text-brand" />
                Verification Code
              </span>
              <Link
                to="/register"
                className="text-xs font-medium text-brand hover:underline"
              >
                Change email?
              </Link>
            </div>
            <div className="grid grid-cols-6 gap-2 sm:gap-2.5" onPaste={handlePaste}>
              {digits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => (inputRefs.current[index] = el)}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleDigitChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  disabled={isLoading || !email}
                  aria-label={`OTP digit ${index + 1}`}
                  className={cn(
                    "h-12 sm:h-13 w-full rounded-lg border-2 text-center text-lg sm:text-xl font-bold bg-white shadow-xs transition-all focus:outline-none",
                    digit
                      ? "border-brand bg-brand/5 text-slate-900"
                      : "border-slate-200 text-slate-900",
                    displayError
                      ? "border-red-300 focus:border-red-500 focus:ring-2 focus:ring-red-200"
                      : "focus:border-brand focus:ring-2 focus:ring-brand/20"
                  )}
                />
              ))}
            </div>
          </div>

          {/* Verify Button */}
          <Button
            type="submit"
            className="w-full h-11 bg-brand hover:bg-brand/90 shadow-md hover:shadow-lg transition-all duration-200"
            disabled={isLoading || !email || digits.join("").length !== OTP_LENGTH}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Verifying & Activating Account...
              </>
            ) : (
              "Verify & Activate Account"
            )}
          </Button>

          {/* Resend OTP Section */}
          <div className="flex items-center justify-between pt-1 text-xs sm:text-sm">
            <span className="text-slate-500">Didn't receive the code?</span>
            <button
              type="button"
              onClick={handleResend}
              disabled={!email || cooldown > 0 || resending}
              className={cn(
                "inline-flex items-center gap-1.5 font-semibold transition-colors",
                cooldown > 0 || !email || resending
                  ? "text-slate-400 cursor-not-allowed"
                  : "text-brand hover:text-brand/80 hover:underline"
              )}
            >
              <RefreshCw className={cn("h-3.5 w-3.5", resending && "animate-spin")} />
              {resending
                ? "Sending..."
                : cooldown > 0
                ? `Resend OTP in ${cooldown}s`
                : "Resend OTP"}
            </button>
          </div>

          {/* Back to Login */}
          <Link
            to="/login"
            className="flex items-center justify-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors group pt-1"
          >
            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-0.5 transition-transform" />
            Back to login
          </Link>
        </form>
      ) : (
        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500 text-center py-6">
          <div className="relative">
            <div className="absolute inset-0 bg-emerald-400/20 rounded-full blur-2xl" />
            <div className="relative w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-emerald-100 to-emerald-50 border-2 border-emerald-200 flex items-center justify-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-600" />
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="text-xl font-bold text-slate-900">Account Activated!</h3>
            <p className="text-sm text-slate-600">
              {isEmployer
                ? "Your Company / Employer account is verified. Redirecting to your Employer Dashboard..."
                : "Your Job Seeker account is verified. Redirecting to your job feed..."}
            </p>
          </div>
        </div>
      )}
    </AuthLayout>
  )
}
