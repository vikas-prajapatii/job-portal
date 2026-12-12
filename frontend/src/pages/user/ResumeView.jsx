import { useEffect, useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useDispatch, useSelector } from "react-redux"
import { Button } from "@/components/ui/button"
import ThemeToggle from "@/components/ui/ThemeToggle"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ArrowLeft, Pencil, Printer, Download, FileText, LayoutTemplate,
} from "lucide-react"
import { fetchResumeById, updateResume } from "@/store/resume/resumeThunk"
import ResumePaper from "@/components/user/resumes/ResumePaper"
import { TEMPLATES } from "@/components/user/resumes/ResumeTemplates"
import api from "@/store/api"
import { toast } from "sonner"

export default function ResumeView() {
  const { id } = useParams()
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const { currentResume: resume, isLoading, isActionLoading, error } = useSelector((s) => s.resume)
  const [fileUrl, setFileUrl] = useState(null)
  const [fileType, setFileType] = useState("")

  useEffect(() => {
    dispatch(fetchResumeById(id))
  }, [dispatch, id])

  useEffect(() => {
    if (error) toast.error(error)
  }, [error])

  useEffect(() => {
    if (!resume?.uploadedFileUrl) {
      setFileUrl(null)
      setFileType("")
      return
    }
    let objectUrl = null
    let cancelled = false
    api.get(`/api/resumes/${id}/file`, { responseType: "blob" })
      .then((res) => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(res.data)
        setFileUrl(objectUrl)
        setFileType(res.data.type || "")
      })
      .catch(() => {
        if (!cancelled) toast.error("Failed to load uploaded resume file")
      })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [id, resume?.uploadedFileUrl])

  const handleDownloadUploaded = async () => {
    try {
      const res = await api.get(`/api/resumes/${id}/file`, {
        params: { download: true },
        responseType: "blob",
      })
      const url = URL.createObjectURL(res.data)
      const a = document.createElement("a")
      a.href = url
      a.download = resume?.uploadedFileName || `${resume?.title || "resume"}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      toast.error("Failed to download resume file")
    }
  }

  const handleTemplateChange = (template) => {
    if (!resume || resume.template === template) return
    dispatch(updateResume({
      resumeId: resume.id,
      data: { title: resume.title, template, visibility: resume.visibility },
    })).then((a) => {
      if (a.meta.requestStatus === "fulfilled") toast.success(`Switched to ${template} template`)
    })
  }

  if (isLoading || !resume) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <div className="bg-card border-b border-border px-6 py-3 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate("/resumes")}>
            <ArrowLeft className="h-4 w-4 mr-1.5" />My Resumes
          </Button>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-20" />
            <Skeleton className="h-9 w-36" />
          </div>
        </div>
        <div className="max-w-4xl w-full mx-auto my-8 bg-white shadow-xl rounded-lg p-12 space-y-6">
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-4 w-72" />
          <Skeleton className="h-px w-full" />
          <div className="space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
      </div>
    )
  }

  const isUploaded = Boolean(resume.uploadedFileUrl)
  const isPdf = fileType === "application/pdf" || resume.uploadedFileName?.toLowerCase().endsWith(".pdf")

  return (
    <div className="min-h-screen bg-muted/40 print:bg-white">
      {/* Action bar — hidden when printing */}
      <div className="bg-card border-b border-border px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-10 print:hidden">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate("/resumes")}>
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Resumes
          </Button>
          <span className="text-sm text-foreground font-semibold hidden sm:block truncate max-w-xs">
            {resume.title}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ThemeToggle className="h-8 w-8 rounded-full" />
          {!isUploaded && (
            <div className="hidden md:flex items-center gap-1 bg-muted/60 border border-border rounded-lg p-1 mr-1">
              <LayoutTemplate className="h-3.5 w-3.5 text-muted-foreground ml-1.5 mr-1" />
              {TEMPLATES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  disabled={isActionLoading}
                  onClick={() => handleTemplateChange(t.value)}
                  className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                    resume.template === t.value
                      ? "bg-indigo-600 text-white"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
          {!isUploaded && (
            <Button variant="outline" size="sm" onClick={() => navigate(`/resumes/${id}/edit`)}>
              <Pencil className="h-4 w-4 mr-1.5" />
              Edit in Studio
            </Button>
          )}
          {isUploaded ? (
            <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white" onClick={handleDownloadUploaded}>
              <Download className="h-4 w-4 mr-1.5" />
              Download File
            </Button>
          ) : (
            <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white" onClick={() => window.print()}>
              <Printer className="h-4 w-4 mr-1.5" />
              Print / Save PDF
            </Button>
          )}
        </div>
      </div>

      {/* Resume paper or Uploaded document viewer */}
      <div className="max-w-4xl mx-2 sm:mx-auto my-4 sm:my-8 shadow-2xl rounded-lg overflow-hidden print:shadow-none print:my-0 print:mx-0 print:max-w-full print:rounded-none">
        {isUploaded ? (
          isPdf && fileUrl ? (
            <iframe
              src={fileUrl}
              title={resume.uploadedFileName || resume.title}
              className="w-full h-[82vh] border-0 bg-white"
            />
          ) : (
            <div className="bg-white p-6 sm:p-12 text-center space-y-4">
              <div className="h-16 w-16 rounded-2xl bg-indigo-50 flex items-center justify-center mx-auto">
                <FileText className="h-8 w-8 text-indigo-600" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900">
                {resume.uploadedFileName || resume.title}
              </h2>
              <p className="text-sm text-slate-500">
                {fileUrl
                  ? "Preview is not available for this document format in the browser."
                  : "Loading document..."}
              </p>
              <Button onClick={handleDownloadUploaded} className="bg-indigo-600 hover:bg-indigo-700 text-white">
                <Download className="h-4 w-4 mr-2" />
                Download Resume
              </Button>
            </div>
          )
        ) : (
          <div className="overflow-x-auto">
            <ResumePaper resume={resume} />
          </div>
        )}
      </div>
    </div>
  )
}
