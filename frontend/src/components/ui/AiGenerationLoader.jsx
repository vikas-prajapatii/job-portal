import { useEffect, useState } from "react"
import { Sparkles, CheckCircle2, Loader2 } from "lucide-react"

const THEMES = {
  blue: {
    border: "border-blue-200",
    bg: "bg-gradient-to-br from-blue-50/95 via-indigo-50/80 to-white",
    badgeBg: "bg-brand",
    titleText: "text-slate-900",
    accentText: "text-blue-700",
    pillBg: "bg-blue-100/80 text-blue-700 border-blue-200",
    barColor: "bg-gradient-to-r from-blue-500 via-indigo-500 to-brand",
    dotActive: "bg-blue-600",
  },
  emerald: {
    border: "border-emerald-200",
    bg: "bg-gradient-to-br from-emerald-50/95 via-teal-50/80 to-white",
    badgeBg: "bg-emerald-600",
    titleText: "text-slate-900",
    accentText: "text-emerald-700",
    pillBg: "bg-emerald-100/80 text-emerald-700 border-emerald-200",
    barColor: "bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600",
    dotActive: "bg-emerald-600",
  },
  orange: {
    border: "border-orange-200",
    bg: "bg-gradient-to-br from-orange-50/95 via-amber-50/80 to-white",
    badgeBg: "bg-orange-600",
    titleText: "text-slate-900",
    accentText: "text-orange-700",
    pillBg: "bg-orange-100/80 text-orange-700 border-orange-200",
    barColor: "bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600",
    dotActive: "bg-orange-600",
  },
  indigo: {
    border: "border-indigo-200",
    bg: "bg-gradient-to-br from-indigo-50/95 via-purple-50/80 to-white",
    badgeBg: "bg-indigo-600",
    titleText: "text-slate-900",
    accentText: "text-indigo-700",
    pillBg: "bg-indigo-100/80 text-indigo-700 border-indigo-200",
    barColor: "bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-600",
    dotActive: "bg-indigo-600",
  },
}

const DEFAULT_STEPS = [
  "Understanding your request…",
  "Analyzing context & patterns…",
  "Structuring AI insights…",
  "Finalizing response…",
]

export default function AiGenerationLoader({
  title = "AI is generating your results",
  subtitle,
  steps = DEFAULT_STEPS,
  variant = "resume",
  theme = "blue",
  stepIntervalMs = 1100,
  className = "",
}) {
  const [activeStep, setActiveStep] = useState(0)
  const [elapsedMs, setElapsedMs] = useState(0)
  const palette = THEMES[theme] || THEMES.blue

  useEffect(() => {
    setActiveStep(0)
    setElapsedMs(0)
    const start = Date.now()

    const stepTimer = setInterval(() => {
      setActiveStep((prev) => (prev < steps.length - 1 ? prev + 1 : prev))
    }, stepIntervalMs)

    const clockTimer = setInterval(() => {
      setElapsedMs(Date.now() - start)
    }, 100)

    return () => {
      clearInterval(stepTimer)
      clearInterval(clockTimer)
    }
  }, [steps.length, stepIntervalMs])

  const elapsedSec = (elapsedMs / 1000).toFixed(1)

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-2xl border ${palette.border} ${palette.bg} p-5 shadow-sm overflow-hidden animate-in fade-in duration-200 ${className}`}
    >
      {/* Top header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`relative h-10 w-10 rounded-xl ${palette.badgeBg} flex items-center justify-center shrink-0 shadow-sm`}>
            <Sparkles className="h-5 w-5 text-white animate-pulse" />
            <span className="absolute -top-1 -right-1 flex h-3 w-3">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${palette.dotActive}`} />
              <span className={`relative inline-flex rounded-full h-3 w-3 bg-white border-2 ${palette.border}`} />
            </span>
          </div>
          <div className="min-w-0 text-left">
            <h4 className={`text-sm sm:text-base font-semibold ${palette.titleText} truncate`}>
              {title}
            </h4>
            <p className={`text-xs ${palette.accentText} font-medium truncate`}>
              {subtitle || steps[activeStep]}
            </p>
          </div>
        </div>

        <span className={`text-[11px] font-mono px-2.5 py-1 rounded-full border shrink-0 ${palette.pillBg}`}>
          {elapsedSec}s
        </span>
      </div>

      {/* Moving progress shimmer bar */}
      <div className="relative h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden mt-4">
        <div className={`absolute inset-y-0 left-0 w-1/3 rounded-full ${palette.barColor} ai-progress-bar`} />
      </div>

      {/* Step pipeline */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-4">
        {steps.map((label, idx) => {
          const done = idx < activeStep
          const current = idx === activeStep
          return (
            <div
              key={label}
              className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-all duration-300 ${
                current
                  ? "bg-white shadow-xs border border-slate-200/80 text-slate-900 font-medium"
                  : done
                    ? "text-emerald-700 bg-white/50"
                    : "text-slate-400"
              }`}
            >
              {done ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              ) : current ? (
                <Loader2 className={`h-3.5 w-3.5 animate-spin shrink-0 ${palette.accentText}`} />
              ) : (
                <span className="h-2 w-2 rounded-full bg-slate-300 mx-0.5 shrink-0" />
              )}
              <span className="truncate">{label}</span>
            </div>
          )
        })}
      </div>

      {/* Live content preview shimmer matching target layout */}
      {variant === "search" && (
        <div className="mt-4 pt-3 border-t border-slate-200/70 space-y-2.5 text-left">
          <div className="flex flex-wrap gap-2">
            <div className="h-6 w-24 rounded-full ai-shimmer" />
            <div className="h-6 w-28 rounded-full ai-shimmer" />
            <div className="h-6 w-20 rounded-full ai-shimmer" />
            <div className="h-6 w-32 rounded-full ai-shimmer" />
          </div>
        </div>
      )}

      {variant === "resume" && (
        <div className="mt-5 pt-4 border-t border-slate-200/70 space-y-4">
          <div className="rounded-xl bg-white/80 border border-slate-200/70 p-4 flex flex-col items-center gap-2.5">
            <div className="h-10 w-24 rounded-lg ai-shimmer" />
            <div className="h-3 w-44 rounded ai-shimmer" />
            <div className="h-2 w-64 max-w-full rounded-full ai-shimmer" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-xl bg-white/80 border border-slate-200/70 p-3.5 space-y-2">
              <div className="h-4 w-28 rounded ai-shimmer" />
              <div className="h-3 w-full rounded ai-shimmer" />
              <div className="h-3 w-5/6 rounded ai-shimmer" />
            </div>
            <div className="rounded-xl bg-white/80 border border-slate-200/70 p-3.5 space-y-2">
              <div className="h-4 w-36 rounded ai-shimmer" />
              <div className="h-3 w-full rounded ai-shimmer" />
              <div className="h-3 w-4/5 rounded ai-shimmer" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {[72, 92, 64, 84, 76, 68].map((w, i) => (
              <div key={i} className="h-6 rounded-full ai-shimmer" style={{ width: `${w}px` }} />
            ))}
          </div>
        </div>
      )}

      {variant === "skills" && (
        <div className="mt-5 pt-4 border-t border-slate-200/70 space-y-3">
          <div className="rounded-xl bg-white/80 border border-slate-200/70 p-4 flex items-center justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="h-4 w-48 rounded ai-shimmer" />
              <div className="h-3 w-full rounded ai-shimmer" />
              <div className="h-3 w-4/5 rounded ai-shimmer" />
            </div>
            <div className="h-16 w-28 rounded-xl ai-shimmer shrink-0" />
          </div>
          <div className="flex flex-wrap gap-2">
            {[88, 70, 96, 78, 84].map((w, i) => (
              <div key={i} className="h-6 rounded-full ai-shimmer" style={{ width: `${w}px` }} />
            ))}
          </div>
        </div>
      )}

      {variant === "matches" && (
        <div className="mt-5 pt-4 border-t border-slate-200/70 space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-xl bg-white/85 border border-slate-200/70 p-4 flex items-center justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-48 rounded ai-shimmer" />
                <div className="h-3 w-36 rounded ai-shimmer" />
                <div className="h-3 w-3/4 rounded ai-shimmer" />
              </div>
              <div className="h-12 w-16 rounded-xl ai-shimmer shrink-0" />
            </div>
          ))}
        </div>
      )}

      {variant === "editor" && (
        <div className="mt-4 pt-3 border-t border-slate-200/70 space-y-2.5">
          <div className="h-3.5 w-32 rounded ai-shimmer" />
          <div className="h-3 w-full rounded ai-shimmer" />
          <div className="h-3 w-11/12 rounded ai-shimmer" />
          <div className="h-3 w-5/6 rounded ai-shimmer" />
          <div className="h-3 w-4/5 rounded ai-shimmer" />
        </div>
      )}
    </div>
  )
}
