import { useNavigate } from "react-router-dom"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  Star, Trash2, Eye, Pencil, Clock, Sparkles, User, FileText,
} from "lucide-react"
import { TEMPLATES, TEMPLATE_BADGE_COLORS, TemplateProfessional } from "./ResumeTemplates"
import { computeCompletionScore } from "@/utils/resumeHelpers"

function timeAgo(iso) {
  if (!iso) return ""
  const d = Math.floor((Date.now() - new Date(iso)) / 86400000)
  if (d <= 0) return "Today"
  if (d === 1) return "Yesterday"
  if (d < 30) return `${d}d ago`
  return `${Math.floor(d / 30)}mo ago`
}

export default function ResumeCard({ resume, onSetDefault, onDelete, onFeedback, isActionLoading }) {
  const navigate = useNavigate()
  const isUploaded = Boolean(resume.uploadedFileUrl || resume.uploadedFileName)
  const fileExt = resume.uploadedFileName?.split(".").pop()?.toUpperCase() || "FILE"
  const tmpl = TEMPLATES.find((t) => t.value === resume.template)
  const PreviewComp = tmpl?.preview ?? TemplateProfessional
  const badgeCls = isUploaded ? "bg-indigo-600 text-white" : (TEMPLATE_BADGE_COLORS[resume.template] ?? "bg-slate-600 text-white")
  const completionScore = computeCompletionScore(resume)

  return (
    <Card className="border-border hover:shadow-lg transition-all overflow-hidden bg-card">
      {/* Mini template preview or uploaded file preview */}
      <div className="h-36 border-b border-border overflow-hidden bg-white relative">
        {isUploaded ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-indigo-50 to-slate-50">
            <div className="h-12 w-12 rounded-xl bg-indigo-100 flex items-center justify-center mb-2">
              <FileText className="h-6 w-6 text-indigo-600" />
            </div>
            <p className="text-xs font-medium text-slate-700 truncate max-w-full px-2">
              {resume.uploadedFileName}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Uploaded {fileExt} Document</p>
          </div>
        ) : (
          <div className="absolute inset-0 scale-[0.92] origin-top-left" style={{ width: "109%", height: "109%" }}>
            <PreviewComp />
          </div>
        )}
        {resume.isDefault && (
          <div className="absolute top-2 right-2 bg-amber-400 text-amber-950 text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
            <Star className="h-3 w-3 fill-current" />
            Default
          </div>
        )}
      </div>

      <CardContent className="p-4">
        <div className="flex items-start gap-3 mb-2">
          <div className="h-10 w-10 rounded-full border border-border bg-muted overflow-hidden flex items-center justify-center shrink-0">
            {resume.personalInfo?.profileImage
              ? <img src={resume.personalInfo.profileImage} alt={resume.personalInfo?.firstName ?? "Profile"} className="h-full w-full object-cover" />
              : isUploaded
              ? <FileText className="h-5 w-5 text-indigo-500" />
              : <User className="h-5 w-5 text-muted-foreground" />}
          </div>
          <div className="flex-1 flex items-start justify-between gap-2 min-w-0">
            <h3 className="font-semibold text-foreground text-sm leading-tight line-clamp-2">{resume.title}</h3>
            <Badge className={`${badgeCls} text-xs shrink-0`}>{isUploaded ? fileExt : (tmpl?.label ?? resume.template)}</Badge>
          </div>
        </div>

        {/* Completion */}
        <div className="mb-3">
          <div className="flex justify-between text-xs mb-1">
            <span className="text-muted-foreground">Completion</span>
            <span className={`font-semibold ${
              completionScore >= 80 ? "text-emerald-500"
              : completionScore >= 50 ? "text-indigo-400"
              : "text-amber-500"
            }`}>
              {completionScore}%
            </span>
          </div>
          <Progress value={completionScore} className="h-1.5" />
        </div>

        <div className="flex items-center justify-between text-xs text-muted-foreground mb-3">
          <span>{resume.visibility}</span>
          {resume.updatedAt && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {timeAgo(resume.updatedAt)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isUploaded && (
            <Button
              variant="outline"
              size="sm"
              className="flex-1 h-8 text-xs"
              onClick={() => navigate(`/resumes/${resume.id}/edit`)}
            >
              <Pencil className="h-3.5 w-3.5 mr-1" />
              Edit
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            onClick={() => navigate(`/resumes/${resume.id}/view`)}
          >
            <Eye className="h-3.5 w-3.5 mr-1" />
            {isUploaded ? "View File" : "View"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs text-purple-400 border-purple-500/30 hover:bg-purple-500/10"
            onClick={() => onFeedback(resume)}
            title="Get AI Career Feedback"
          >
            <Sparkles className="h-3.5 w-3.5 mr-1" />
            AI
          </Button>
          {!resume.isDefault && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-amber-500"
              disabled={isActionLoading}
              onClick={() => onSetDefault(resume.id)}
              title="Set as default"
            >
              <Star className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-red-500"
            disabled={isActionLoading}
            onClick={() => onDelete(resume)}
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
