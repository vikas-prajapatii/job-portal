import { useEffect } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { useDispatch, useSelector } from "react-redux"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { resetPasswordSchema } from "../../validations/authSchemas"

import AuthLayout from "../../components/auth/AuthLayout"
import PasswordStrengthMeter from "../../components/auth/PasswordStrengthMeter"
import { Button } from "../../components/ui/button"
import { PasswordInput } from "../../components/ui/password-input"
import { Label } from "../../components/ui/label"
import {
  AlertCircle,
  Loader2,
  Lock,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react"
import { resetPassword } from "../../store/user/userThunk"
import { resetError, resetResetPasswordSuccess } from "../../store/user/userAuth"
import { cn } from "../../lib/utils"

export default function ResetPassword() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get("token") || ""

  const { isLoading, error, resetPasswordSuccess } = useSelector(
    (state) => state.auth
  )

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  })

  const passwordValue = watch("password")

  useEffect(() => {
    return () => {
      dispatch(resetError())
      dispatch(resetResetPasswordSuccess())
    }
  }, [dispatch])

  useEffect(() => {
    if (!resetPasswordSuccess) return
    const timer = setTimeout(() => {
      navigate("/login", { replace: true })
    }, 2500)
    return () => clearTimeout(timer)
  }, [resetPasswordSuccess, navigate])

  const onSubmit = (data) => {
    if (!token) return
    dispatch(resetPassword({ token, password: data.password }))
  }

  return (
    <AuthLayout
      title="Set a new password"
      description="Create a strong password to secure your account"
      footerText="Remember your password?"
      footerLink="/login"
      footerLinkText="Back to login"
    >
      {!token ? (
        <div className="space-y-5 text-center py-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-red-100 flex items-center justify-center">
            <AlertCircle className="h-8 w-8 text-red-600" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-slate-900">
              Invalid or Missing Reset Link
            </h3>
            <p className="text-sm text-slate-600">
              This password reset link is incomplete or has expired. Please request a new one.
            </p>
          </div>
          <Link to="/forgot-password" className="block">
            <Button className="w-full h-11 bg-brand hover:bg-brand/90">
              Request New Reset Link
            </Button>
          </Link>
        </div>
      ) : !resetPasswordSuccess ? (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {error && (
            <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg animate-in slide-in-from-top-2">
              <div className="flex-shrink-0">
                <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center">
                  <AlertCircle className="h-5 w-5 text-red-600" />
                </div>
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-red-900">Reset Failed</p>
                <p className="text-sm text-red-700 mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {/* New Password */}
          <div className="space-y-2">
            <Label htmlFor="password" className="text-sm font-semibold text-slate-700">
              New Password
            </Label>
            <div className="relative group">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand transition-colors pointer-events-none z-10">
                <Lock className="h-4 w-4" />
              </div>
              <PasswordInput
                id="password"
                autoComplete="new-password"
                placeholder="Enter new strong password"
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

          {/* Confirm Password */}
          <div className="space-y-2">
            <Label
              htmlFor="confirmPassword"
              className="text-sm font-semibold text-slate-700"
            >
              Confirm New Password
            </Label>
            <div className="relative group">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-brand transition-colors pointer-events-none z-10">
                <Lock className="h-4 w-4" />
              </div>
              <PasswordInput
                id="confirmPassword"
                autoComplete="new-password"
                placeholder="Re-enter your new password"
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

          <Button
            type="submit"
            className="w-full h-11 bg-brand hover:bg-brand/90 shadow-md hover:shadow-lg transition-all duration-200"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Updating Password...
              </>
            ) : (
              <>
                <ShieldCheck className="mr-2 h-4 w-4" />
                Update Password
              </>
            )}
          </Button>

          <Link
            to="/login"
            className="flex items-center justify-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors group"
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
            <h3 className="text-xl font-bold text-slate-900">Password Updated!</h3>
            <p className="text-sm text-slate-600">
              Your password has been reset successfully. Redirecting you to sign in...
            </p>
          </div>
          <Link to="/login" className="block">
            <Button className="w-full h-11 bg-brand hover:bg-brand/90">
              Sign in with New Password
            </Button>
          </Link>
        </div>
      )}
    </AuthLayout>
  )
}
