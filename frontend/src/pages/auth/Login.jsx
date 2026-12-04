import { useEffect, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { useDispatch, useSelector } from "react-redux"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { loginSchema } from "../../validations/authSchemas"
import { toast } from "sonner"

import AuthLayout from "../../components/auth/AuthLayout"
import GoogleButton from "../../components/auth/GoogleButton"
import { Button } from "../../components/ui/button"
import { Input } from "../../components/ui/input"
import { PasswordInput } from "../../components/ui/password-input"
import { Label } from "../../components/ui/label"
import {
  AlertCircle,
  Loader2,
  Mail,
  Lock,
  ArrowRight,
  Users,
  Building2,
  ShieldCheck,
  KeyRound,
} from "lucide-react"
import { resetError } from "../../store/user/userAuth"
import { loginUser, fetchCurrentUser } from "../../store/user/userThunk"
import { getRoleBasedRedirect } from "../../utils/roleRedirect"
import { cn } from "../../lib/utils"

const PORTAL_META = {
  ROLE_JOB_SEEKER: {
    label: "Job Seeker",
    icon: Users,
    subtitle: "Discover AI-matched roles, optimize your resume, and track applications.",
    placeholderEmail: "you@example.com",
  },
  ROLE_EMPLOYER: {
    label: "Company / Employer",
    icon: Building2,
    subtitle: "Post openings, manage your company profile, and screen candidates with AI.",
    placeholderEmail: "hr@company.com",
  },
}

export default function Login() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { isLoading, error, unverifiedEmail, isAuthenticated, user } = useSelector(
    (state) => state.auth
  )

  const initialPortal =
    searchParams.get("portal") === "employer" ? "ROLE_EMPLOYER" : "ROLE_JOB_SEEKER"
  const [selectedPortal, setSelectedPortal] = useState(initialPortal)
  const [oauthError, setOauthError] = useState(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  })

  // Parse Google OAuth tokens or error from redirect URL
  useEffect(() => {
    const token = searchParams.get("token")
    const errParam = searchParams.get("error")
    if (errParam) {
      setOauthError(errParam)
    }
    if (token) {
      localStorage.setItem("accessToken", token)
      dispatch(fetchCurrentUser())
    }
  }, [dispatch, searchParams])

  // Redirect strictly based on authenticated backend role
  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role && user.role !== selectedPortal && user.role !== "ROLE_ADMIN") {
        const actualLabel =
          user.role === "ROLE_EMPLOYER" ? "Company / Employer" : "Job Seeker"
        toast.info(`Signed in to your ${actualLabel} account.`)
      }
      navigate(getRoleBasedRedirect(user.role), { replace: true })
    }
  }, [isAuthenticated, user, navigate, selectedPortal])

  useEffect(() => {
    return () => {
      dispatch(resetError())
    }
  }, [dispatch])

  const onSubmit = async (data) => {
    dispatch(loginUser(data))
  }

  const portalInfo = PORTAL_META[selectedPortal]

  return (
    <AuthLayout
      title="Welcome back"
      description={
        selectedPortal === "ROLE_EMPLOYER"
          ? "Sign in to your Company & Hiring Workspace"
          : "Sign in to continue your career journey"
      }
      footerText="Don't have an account?"
      footerLink={`/register?role=${selectedPortal === "ROLE_EMPLOYER" ? "employer" : "seeker"}`}
      footerLinkText="Create account"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* Role Portal Switcher */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
            {Object.entries(PORTAL_META).map(([roleKey, meta]) => {
              const Icon = meta.icon
              const active = selectedPortal === roleKey
              return (
                <button
                  key={roleKey}
                  type="button"
                  onClick={() => setSelectedPortal(roleKey)}
                  disabled={isLoading}
                  className={cn(
                    "flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200",
                    active
                      ? "bg-white text-brand shadow-sm ring-1 ring-slate-200/80"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <Icon className={cn("h-4 w-4", active ? "text-brand" : "text-slate-400")} />
                  <span>{meta.label}</span>
                </button>
              )
            })}
          </div>
          <p className="text-xs text-slate-500 text-center px-2">{portalInfo.subtitle}</p>
        </div>

        {/* Error Alert */}
        {(error || oauthError) && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg animate-in slide-in-from-top-2 space-y-3">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0">
                <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center">
                  <AlertCircle className="h-5 w-5 text-red-600" />
                </div>
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-red-900">
                  {unverifiedEmail ? "Email Verification Required" : "Authentication Failed"}
                </p>
                <p className="text-sm text-red-700 mt-0.5">{error || oauthError}</p>
              </div>
            </div>

            {unverifiedEmail && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  navigate(`/verify-otp?email=${encodeURIComponent(unverifiedEmail)}`)
                }
                className="w-full border-red-300 bg-white text-red-700 hover:bg-red-100 hover:text-red-900 font-semibold"
              >
                <KeyRound className="h-3.5 w-3.5 mr-1.5" />
                Verify Email with OTP Now
                <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
              </Button>
            )}
          </div>
        )}

        {/* Email Field */}
        <div className="space-y-2">
          <Label htmlFor="email" className="text-sm font-semibold text-slate-700">
            Email address
          </Label>
          <div className="relative group">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand transition-colors">
              <Mail className="h-4 w-4" />
            </div>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder={portalInfo.placeholderEmail}
              {...register("email")}
              className={cn(
                "pl-10 h-11 transition-all",
                errors.email
                  ? "border-red-300 focus-visible:ring-red-500"
                  : "focus-visible:ring-brand focus-visible:border-brand"
              )}
              disabled={isLoading}
            />
          </div>
          {errors.email && (
            <p className="text-xs text-red-600 flex items-center gap-1.5 mt-1.5 animate-in slide-in-from-top-1">
              <AlertCircle className="h-3 w-3" />
              {errors.email.message}
            </p>
          )}
        </div>

        {/* Password Field */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-sm font-semibold text-slate-700">
              Password
            </Label>
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-brand hover:text-brand/80 transition-colors hover:underline underline-offset-2"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative group">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand transition-colors pointer-events-none z-10">
              <Lock className="h-4 w-4" />
            </div>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              {...register("password")}
              className={cn(
                "pl-10 h-11 transition-all",
                errors.password
                  ? "border-red-300 focus-visible:ring-red-500"
                  : "focus-visible:ring-brand focus-visible:border-brand"
              )}
              disabled={isLoading}
            />
          </div>
          {errors.password && (
            <p className="text-xs text-red-600 flex items-center gap-1.5 mt-1.5 animate-in slide-in-from-top-1">
              <AlertCircle className="h-3 w-3" />
              {errors.password.message}
            </p>
          )}
        </div>

        {/* Login Button */}
        <Button
          type="submit"
          className="w-full h-11 bg-brand hover:bg-brand/90 shadow-md hover:shadow-lg transition-all duration-200 group"
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              Sign in as {portalInfo.label}
              <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
            </>
          )}
        </Button>

        {/* Divider */}
        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-white px-3 text-slate-500 font-medium">Or continue with</span>
          </div>
        </div>

        {/* Google Login */}
        <GoogleButton role={selectedPortal} />

        {/* Security Note */}
        <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 pt-1">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          <span>Role-based access protected with JWT & email verification</span>
        </div>
      </form>
    </AuthLayout>
  )
}
