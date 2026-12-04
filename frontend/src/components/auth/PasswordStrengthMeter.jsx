import { Check, X } from "lucide-react"

const RULES = [
  { id: "length", label: "8+ chars", test: (p) => p.length >= 8 },
  { id: "upper", label: "Uppercase", test: (p) => /[A-Z]/.test(p) },
  { id: "lower", label: "Lowercase", test: (p) => /[a-z]/.test(p) },
  { id: "digit", label: "Number", test: (p) => /[0-9]/.test(p) },
  { id: "special", label: "Symbol (@$!%*?&)", test: (p) => /[@$!%*?&]/.test(p) },
]

export default function PasswordStrengthMeter({ password = "" }) {
  if (!password) return null

  const passedCount = RULES.filter((r) => r.test(password)).length
  const strengthLabel =
    passedCount <= 2 ? "Weak" : passedCount <= 4 ? "Fair" : "Strong"
  const barColor =
    passedCount <= 2
      ? "bg-red-500"
      : passedCount <= 4
      ? "bg-amber-500"
      : "bg-emerald-500"
  const labelColor =
    passedCount <= 2
      ? "text-red-600"
      : passedCount <= 4
      ? "text-amber-600"
      : "text-emerald-600"

  return (
    <div className="space-y-2 pt-1 animate-in fade-in duration-200">
      <div className="flex items-center justify-between text-xs">
        <div className="flex flex-1 gap-1.5 mr-3">
          {[1, 2, 3, 4, 5].map((step) => (
            <div
              key={step}
              className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${
                step <= passedCount ? barColor : "bg-slate-200"
              }`}
            />
          ))}
        </div>
        <span className={`font-semibold ${labelColor}`}>{strengthLabel}</span>
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {RULES.map((rule) => {
          const ok = rule.test(password)
          return (
            <span
              key={rule.id}
              className={`inline-flex items-center gap-1 text-[11px] font-medium transition-colors ${
                ok ? "text-emerald-600" : "text-slate-400"
              }`}
            >
              {ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
              {rule.label}
            </span>
          )
        })}
      </div>
    </div>
  )
}
