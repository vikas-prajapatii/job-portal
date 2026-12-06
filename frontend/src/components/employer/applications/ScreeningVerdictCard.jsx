import { CheckCircle2, AlertCircle, XCircle, HelpCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

function deriveDecision(screening) {
  if (screening?.selectionDecision) return screening.selectionDecision
  const score = screening?.overallScore ?? screening?.score
  if (score == null) return null
  if (score >= 75) return "SELECTED"
  if (score >= 50) return "NEEDS_REVIEW"
  return "NOT_SELECTED"
}

const VERDICT_CFG = {
  SELECTED: {
    label: "Selected / Recommended",
    heading: "Why This Resume Was Selected",
    icon: CheckCircle2,
    boxClass: "border-emerald-200 bg-emerald-50/70",
    badgeClass: "bg-emerald-100 text-emerald-700 border-emerald-200",
    titleClass: "text-emerald-800",
    textClass: "text-emerald-900/90",
  },
  NEEDS_REVIEW: {
    label: "Needs Manual Review",
    heading: "Why Manual Review Is Recommended",
    icon: AlertCircle,
    boxClass: "border-amber-200 bg-amber-50/70",
    badgeClass: "bg-amber-100 text-amber-700 border-amber-200",
    titleClass: "text-amber-800",
    textClass: "text-amber-900/90",
  },
  NOT_SELECTED: {
    label: "Not Selected",
    heading: "Why This Resume Was Not Selected",
    icon: XCircle,
    boxClass: "border-red-200 bg-red-50/70",
    badgeClass: "bg-red-100 text-red-700 border-red-200",
    titleClass: "text-red-800",
    textClass: "text-red-900/90",
  },
}

/**
 * Displays the AI selection verdict (Selected / Needs Review / Not Selected)
 * and the explicit reason explaining why the resume was or was not selected.
 */
export default function ScreeningVerdictCard({ screening, className }) {
  const decision = deriveDecision(screening)
  if (!decision) return null

  const cfg = VERDICT_CFG[decision] ?? {
    label: decision,
    heading: "AI Screening Decision Reason",
    icon: HelpCircle,
    boxClass: "border-slate-200 bg-slate-50",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    titleClass: "text-slate-800",
    textClass: "text-slate-700",
  }
  const Icon = cfg.icon
  const reason = screening?.decisionReason || screening?.summary

  return (
    <div className={cn("rounded-xl border p-4 space-y-2", cfg.boxClass, className)}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className={cn("flex items-center gap-2 text-sm font-semibold", cfg.titleClass)}>
          <Icon className="h-4 w-4 shrink-0" />
          <span>{cfg.heading}</span>
        </div>
        <Badge className={cn("text-xs border font-semibold", cfg.badgeClass)}>
          {cfg.label}
        </Badge>
      </div>
      {reason && (
        <p className={cn("text-sm leading-relaxed", cfg.textClass)}>
          {reason}
        </p>
      )}
    </div>
  )
}
