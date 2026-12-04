import { useEffect } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { useDispatch, useSelector } from "react-redux"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { registerSchema } from "../../validations/authSchemas"
import { toast } from "sonner"

import AuthLayout from "../../components/auth/AuthLayout"
import GoogleButton from "../../components/auth/GoogleButton"
import PasswordStrengthMeter from "../../components/auth/PasswordStrengthMeter"
import { Button } from "../../components/ui/button"
import { Input } from "../../components/ui/input"
import { PasswordInput } from "../../components/ui/password-input"
import { Label } from "../../components/ui/label"
import {
  AlertCircle,
  Loader2,
  Mail,
  Lock,
  User,
  Building2,
  Users,
  ArrowRight,
  Check,
  ShieldCheck,
} from "lucide-react"
import { registerUser } from "../../store/user/userThunk"
import { resetError } from "../../store/user/userAuth"
import { getRoleBasedRedirect } from "../../utils/roleRedirect"
import { cn } from "../../lib/utils"

export default function Register() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { isLoading, error, isAuthenticated, user } = useSelector(
    (state) => state.auth
  )

  const defaultRole =
    searchParams.get("role") === "employer" ? "ROLE_EMPLOYER" : "ROLE_JOB_SEEKER"

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      role: defaultRole,
    },
  })

  const selectedRole = watch("role")
  const passwordValue = watch("password")

  // Redirect already authenticated users
  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getRoleBasedRedirect(user.role), { replace: true })
    }
  }, [isAuthenticated, user, navigate])

  useEffect(() => {
    return () => {
      dispatch(resetError())
    }
  }, [dispatch])

  const onSubmit = async (data) => {
    try {
      const res = await dispatch(registerUser(data)).unwrap()
      if (!res?.jwt) {
        const targetEmail = res?.user?.email || data.email.trim().toLowerCase()
        const targetRole = res?.user?.role || data.role
        toast.success("Verification OTP sent! Please check your email inbox.")
        navigate(
          `/verify-otp?email=${encodeURIComponent(targetEmail)}&role=${encodeURIComponent(
            targetRole
          )}`
        )
      }
    } catch {
      // Error state is handled by authSlice
    }
  }

  const isEmployer = selectedRole === "ROLE_EMPLOYER"

  return (
    <AuthLayout
      title="Create your account"
      description={
        isEmployer
          ? "Launch your Company Hiring Workspace with email verification"
          : "Verify your email to unlock AI job matching & applications"
      }
      footerText="Already have an account?"
      footerLink={`/login?portal=${isEmployer ? "employer" : "seeker"}`}
      footerLinkText="Sign in"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* 2-Step Verification Progress Bar */}
        <div className="flex items-center justify-center gap-2 text-xs pb-1">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand/10 text-brand font-semibold">
            <span className="w-4 h-4 rounded-full bg-brand text-white flex items-center justify-center text-[10px]">
              1
            </span>
            Account Details
          </div>
          <div className="w-6 h-px bg-slate-300" />
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 font-medium">
            <span className="w-4 h-4 rounded-full bg-slate-300 text-slate-700 flex items-center justify-center text-[10px]">
              2
            </span>
            Verify Email OTP
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg animate-in slide-in-from-top-2">
            <div className="flex-shrink-0">
              <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center">
                <AlertCircle className="h-5 w-5 text-red-600" />
              </div>
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-red-900">Registration Failed</p>
              <p className="text-sm text-red-700 mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {/* Role Selector First */}
        <div className="space-y-2">
          <Label className="text-sm font-semibold text-slate-700">Account Type</Label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setValue("role", "ROLE_JOB_SEEKER")}
              disabled={isLoading}
              className={cn(
                "relative flex flex-col items-center gap-2 p-3.5 rounded-xl border-2 transition-all duration-200",
                selectedRole === "ROLE_JOB_SEEKER"
                  ? "border-brand bg-brand/5 shadow-sm"
                  : "border-slate-200 bg-white hover:border-slate-300"
              )}
            >
              <div
                className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center transition-colors",
                  selectedRole === "ROLE_JOB_SEEKER" ? "bg-brand/10" : "bg-slate-100"
                )}
              >
                <Users
                  className={cn(
                    "h-5 w-5",
                    selectedRole === "ROLE_JOB_SEEKER" ? "text-brand" : "text-slate-600"
                  )}
                />
              </div>
              <div className="text-center">
                <p
                  className={cn(
                    "text-sm font-semibold",
                    selectedRole === "ROLE_JOB_SEEKER" ? "text-brand" : "text-slate-700"
                  )}
                >
                  Job Seeker
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Apply & AI match jobs
                </p>
              </div>
              {selectedRole === "ROLE_JOB_SEEKER" && (
                <div className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full bg-brand flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={() => setValue("role", "ROLE_EMPLOYER")}
              disabled={isLoading}
              className={cn(
                "relative flex flex-col items-center gap-2 p-3.5 rounded-xl border-2 transition-all duration-200",
                selectedRole === "ROLE_EMPLOYER"
                  ? "border-brand bg-brand/5 shadow-sm"
                  : "border-slate-200 bg-white hover:border-slate-300"
              )}
            >
              <div
                className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center transition-colors",
                  selectedRole === "ROLE_EMPLOYER" ? "bg-brand/10" : "bg-slate-100"
                )}
              >
                <Building2
                  className={cn(
                    "h-5 w-5",
                    selectedRole === "ROLE_EMPLOYER" ? "text-brand" : "text-slate-600"
                  )}
                />
              </div>
              <div className="text-center">
                <p
                  className={cn(
                    "text-sm font-semibold",
                    selectedRole === "ROLE_EMPLOYER" ? "text-brand" : "text-slate-700"
                  )}
                >
                  Company / Employer
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Hire & screen talent
                </p>
              </div>
              {selectedRole === "ROLE_EMPLOYER" && (
                <div className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full bg-brand flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />
                </div>
              )}
            </button>
          </div>
          {errors.role && (
            <p className="text-xs text-red-600 flex items-center gap-1.5 mt-1 animate-in slide-in-from-top-1">
              <AlertCircle className="h-3 w-3" />
              {errors.role.message}
            </p>
          )}
        </div>

        {/* Full Name Field */}
        <div className="space-y-1.5">
          <Label htmlFor="fullName" className="text-sm font-semibold text-slate-700">
            {isEmployer ? "Recruiter / Contact Full Name" : "Full Name"}
          </Label>
          <div className="relative group">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand transition-colors">
              <User className="h-4 w-4" />
            </div>
            <Input
              id="fullName"
              type="text"
              autoComplete="name"
              placeholder={isEmployer ? "Priya Sharma (HR Lead)" : "Alex Morgan"}
              {...register("fullName")}
              className={cn(
                "pl-10 h-11 transition-all",
                errors.fullName
                  ? "border-red-300 focus-visible:ring-red-500"
                  : "focus-visible:ring-brand focus-visible:border-brand"
              )}
              disabled={isLoading}
            />
          </div>
          {errors.fullName && (
            <p className="text-xs text-red-600 flex items-center gap-1.5 mt-1 animate-in slide-in-from-top-1">
              <AlertCircle className="h-3 w-3" />
              {errors.fullName.message}
            </p>
          )}
        </div>

        {/* Email Field */}
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-sm font-semibold text-slate-700">
            {isEmployer ? "Work Email Address" : "Email Address"}
          </Label>
          <div className="relative group">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand transition-colors">
              <Mail className="h-4 w-4" />
            </div>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder={isEmployer ? "hr@yourcompany.com" : "you@example.com"}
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
          {errors.email ? (
            <p className="text-xs text-red-600 flex items-center gap-1.5 mt-1 animate-in slide-in-from-top-1">
              <AlertCircle className="h-3 w-3" />
              {errors.email.message}
            </p>
          ) : (
            <p className="text-[11px] text-slate-500">
              We'll send a 6-digit OTP to verify this email before activating your account.
            </p>
          )}
        </div>

        {/* Password Field */}
        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-sm font-semibold text-slate-700">
            Password
          </Label>
          <div className="relative group">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand transition-colors pointer-events-none z-10">
              <Lock className="h-4 w-4" />
            </div>
            <PasswordInput
              id="password"
              autoComplete="new-password"
              placeholder="Create a strong password"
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
          <PasswordStrengthMeter password={passwordValue} />
          {errors.password && (
            <p className="text-xs text-red-600 flex items-center gap-1.5 mt-1 animate-in slide-in-from-top-1">
              <AlertCircle className="h-3 w-3" />
              {errors.password.message}
            </p>
          )}
        </div>

        {/* Confirm Password Field */}
        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword" className="text-sm font-semibold text-slate-700">
            Confirm Password
          </Label>
          <div className="relative group">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand transition-colors pointer-events-none z-10">
              <Lock className="h-4 w-4" />
            </div>
            <PasswordInput
              id="confirmPassword"
              autoComplete="new-password"
              placeholder="Confirm your password"
              {...register("confirmPassword")}
              className={cn(
                "pl-10 h-11 transition-all",
                errors.confirmPassword
                  ? "border-red-300 focus-visible:ring-red-500"
                  : "focus-visible:ring-brand focus-visible:border-brand"
              )}
              disabled={isLoading}
            />
          </div>
          {errors.confirmPassword && (
            <p className="text-xs text-red-600 flex items-center gap-1.5 mt-1 animate-in slide-in-from-top-1">
              <AlertCircle className="h-3 w-3" />
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          className="w-full h-11 bg-brand hover:bg-brand/90 shadow-md hover:shadow-lg transition-all duration-200 group"
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Sending Verification OTP...
            </>
          ) : (
            <>
              Continue & Verify Email
              <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
            </>
          )}
        </Button>

        {/* Divider */}
        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-white px-3 text-slate-500 font-medium">
              Or continue with
            </span>
          </div>
        </div>

        {/* Google Sign Up */}
        <GoogleButton role={selectedRole}>Sign up with Google</GoogleButton>

        {/* Terms & Security */}
        <div className="space-y-1.5 pt-1 text-center">
          <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>Your account activates only after email OTP verification</span>
          </p>
          <p className="text-xs text-slate-500">
            By continuing, you agree to our{" "}
            <Link
              to="/terms"
              className="text-brand hover:text-brand/80 underline underline-offset-2"
            >
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link
              to="/privacy"
              className="text-brand hover:text-brand/80 underline underline-offset-2"
            >
              Privacy Policy
            </Link>
          </p>
        </div>
      </form>
    </AuthLayout>
  )
}
