import { useEffect, useState } from "react"
import { toast } from "sonner"
import {
  FileText, Download, ExternalLink, Loader2, Sparkles, AlertCircle,
} from "lucide-react"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import ResumePaper from "@/components/user/resumes/ResumePaper"
import api from "@/store/api"

/**
 * Employer modal to inspect a candidate's submitted resume (uploaded PDF/DOC/DOCX or built resume)
 * and optionally send it directly to AI screening.
 */
export default function CandidateResumeDialog({
  open,
  onClose,
  applicationId,
  candidateName,
  onSendToScreening,
  isScreening = false,
}) {
  const [resume, setResume] = useState(null)
  const [fileUrl, setFileUrl] = useState(null)
  const [fileType, setFileType] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!open || !applicationId) return
    let active = true
    let objectUrl = null

    async function loadResume() {
      setLoading(true)
      setError(null)
      setResume(null)
      setFileUrl(null)
      try {
        const { data } = await api.get(`/api/applications/${applicationId}/resume`)
        if (!active) return
        setResume(data)

        if (data?.uploadedFileUrl) {
          const fileResp = await api.get(`/api/applications/${applicationId}/resume/file`, {
            responseType: "blob",
          })
          if (!active) return
          const mime = fileResp.data?.type || "application/pdf"
          setFileType(mime)
          objectUrl = URL.createObjectURL(fileResp.data)
          setFileUrl(objectUrl)
        }
      } catch (err) {
        if (!active) return
        setError(err.response?.data?.message || "Failed to load candidate resume")
      } finally {
        if (active) setLoading(false)
      }
    }

    loadResume()
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [open, applicationId])

  const handleDownload = async () => {
    try {
      const resp = await api.get(`/api/applications/${applicationId}/resume/file?download=true`, {
        responseType: "blob",
      })
      const url = URL.createObjectURL(resp.data)
      const a = document.createElement("a")
      a.href = url
      a.download = resume?.uploadedFileName || `${candidateName || "candidate"}-resume.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      toast.error("Failed to download resume file")
    }
  }

  const isPdf = fileType.includes("pdf") || /\.pdf$/i.test(resume?.uploadedFileName || "")

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <FileText className="h-4 w-4 text-brand" />
            {candidateName ? `${candidateName} — Resume` : "Candidate Resume"}
            {resume?.title && (
              <span className="text-xs font-normal text-slate-400">({resume.title})</span>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50">
          {loading && (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-brand" />
              <p className="text-sm">Loading candidate resume...</p>
            </div>
          )}

          {!loading && error && (
            <div className="flex flex-col items-center justify-center py-16 gap-2 text-center px-4">
              <AlertCircle className="h-8 w-8 text-red-500" />
              <p className="text-sm font-medium text-slate-700">{error}</p>
            </div>
          )}

          {!loading && !error && resume?.uploadedFileUrl && fileUrl && (
            isPdf ? (
              <iframe
                src={fileUrl}
                title={resume.uploadedFileName || "Candidate Resume PDF"}
                className="w-full h-[65vh] border-0 bg-white"
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-16 gap-3 text-center px-6">
                <FileText className="h-10 w-10 text-slate-400" />
                <p className="text-sm font-semibold text-slate-800">
                  {resume.uploadedFileName || "Uploaded Document"}
                </p>
                <p className="text-xs text-slate-500">
                  Inline preview is available for PDFs. Download the file below to view this document.
                </p>
                <Button size="sm" variant="outline" onClick={handleDownload} className="gap-1.5">
                  <Download className="h-3.5 w-3.5" /> Download Document
                </Button>
              </div>
            )
          )}

          {!loading && !error && resume && !resume.uploadedFileUrl && (
            <div className="p-4 flex justify-center">
              <div className="w-full max-w-2xl bg-white shadow-sm rounded-lg overflow-hidden">
                <ResumePaper resume={resume} />
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <div className="flex items-center gap-2">
            {resume?.uploadedFileUrl && fileUrl && (
              <>
                <Button size="sm" variant="outline" onClick={handleDownload} className="gap-1.5 text-xs">
                  <Download className="h-3.5 w-3.5" /> Download
                </Button>
                <a href={fileUrl} target="_blank" rel="noopener noreferrer">
                  <Button size="sm" variant="outline" className="gap-1.5 text-xs">
                    <ExternalLink className="h-3.5 w-3.5" /> Open in Tab
                  </Button>
                </a>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            {onSendToScreening && (
              <Button
                size="sm"
                onClick={onSendToScreening}
                disabled={loading || !!error || isScreening}
                className="gap-1.5 bg-brand hover:bg-brand/90 text-xs"
              >
                {isScreening
                  ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Screening...</>
                  : <><Sparkles className="h-3.5 w-3.5" />Send Resume to AI Screening</>}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
