import { useEffect, useRef, useState } from "react"
import { useDispatch, useSelector } from "react-redux"
import { useNavigate } from "react-router-dom"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Skeleton } from "@/components/ui/skeleton"
import { FileText, Eye, Upload, X, Loader2, Plus } from "lucide-react"
import { toast } from "sonner"
import { fetchMyResumes, uploadResume } from "@/store/resume/resumeThunk"

const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED_EXT = /\.(pdf|doc|docx)$/i

const TEMPLATE_COLORS = {
  PROFESSIONAL: "bg-slate-800 text-white",
  CLASSIC:      "bg-amber-800 text-white",
  MODERN:       "bg-blue-600 text-white",
  MINIMAL:      "bg-gray-500 text-white",
  CREATIVE:     "bg-violet-600 text-white",
}

function formatFileSize(bytes) {
  if (!bytes) return ""
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function SelectResume({ selectedResume, setSelectedResume }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)

  const { resumes, isLoading, isActionLoading } = useSelector((s) => s.resume)

  const [pendingFile, setPendingFile] = useState(null)
  const [uploadTitle, setUploadTitle] = useState("")
  const [isDragging, setIsDragging]   = useState(false)

  useEffect(() => {
    dispatch(fetchMyResumes())
  }, [dispatch])

  const handleFilePick = (file) => {
    if (!file) return
    if (!ALLOWED_EXT.test(file.name)) {
      toast.error("Only PDF, DOC, and DOCX files are supported")
      return
    }
    if (file.size > MAX_BYTES) {
      toast.error("Resume file must not exceed 10 MB")
      return
    }
    setPendingFile(file)
    setUploadTitle(file.name.replace(/\.[^/.]+$/, "").slice(0, 150))
  }

  const handleUpload = async () => {
    if (!pendingFile) return
    try {
      const created = await dispatch(
        uploadResume({
          file: pendingFile,
          title: uploadTitle.trim() || undefined,
          visibility: "PRIVATE",
          isDefault: resumes.length === 0,
        })
      ).unwrap()
      setSelectedResume(created.id.toString())
      setPendingFile(null)
      setUploadTitle("")
      toast.success("Resume uploaded and selected!")
    } catch (err) {
      toast.error(err || "Failed to upload resume")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 mb-1">Select or Upload Resume</h2>
          <p className="text-slate-600 text-sm">
            Upload a PDF/DOC/DOCX resume or choose one from your saved resumes
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => navigate("/resumes")}
          className="shrink-0"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          Build Resume
        </Button>
      </div>

      {/* Upload Resume Card */}
      <Card className="border-slate-200">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-brand" />
            <h3 className="text-sm font-semibold text-slate-900">Upload New Resume</h3>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => {
              handleFilePick(e.target.files?.[0])
              e.target.value = ""
            }}
          />

          {!pendingFile ? (
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setIsDragging(false)
                handleFilePick(e.dataTransfer.files?.[0])
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                isDragging
                  ? "border-brand bg-blue-50"
                  : "border-slate-300 hover:border-brand/60 hover:bg-slate-50"
              }`}
            >
              <Upload className="h-8 w-8 mx-auto mb-2 text-slate-400" />
              <p className="text-sm font-medium text-slate-700">
                Click to upload or drag & drop your resume here
              </p>
              <p className="text-xs text-slate-400 mt-1">PDF, DOC, or DOCX · Max 10 MB</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/70 p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="h-6 w-6 text-brand shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{pendingFile.name}</p>
                    <p className="text-xs text-slate-500">{formatFileSize(pendingFile.size)}</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isActionLoading}
                  onClick={() => { setPendingFile(null); setUploadTitle("") }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1">
                  <Label htmlFor="apply-resume-title" className="sr-only">Resume Title</Label>
                  <Input
                    id="apply-resume-title"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="Resume title (optional)"
                    maxLength={150}
                    disabled={isActionLoading}
                  />
                </div>
                <Button
                  type="button"
                  onClick={handleUpload}
                  disabled={isActionLoading}
                  className="bg-brand hover:bg-brand/90 shrink-0"
                >
                  {isActionLoading
                    ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Uploading...</>
                    : <><Upload className="h-4 w-4 mr-2" />Upload & Select</>}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Saved Resumes List */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-700">Saved Resumes</h3>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-20 w-full rounded-lg" />
            ))}
          </div>
        ) : resumes.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-slate-200 rounded-xl text-slate-500">
            <FileText className="h-9 w-9 mx-auto mb-2 text-slate-300" />
            <p className="font-medium text-sm">No saved resumes yet</p>
            <p className="text-xs mt-1">
              Upload your resume above or{" "}
              <button
                type="button"
                className="text-blue-600 hover:underline"
                onClick={() => navigate("/resumes")}
              >
                create one with Resume Builder
              </button>.
            </p>
          </div>
        ) : (
          <RadioGroup
            value={selectedResume}
            onValueChange={setSelectedResume}
          >
            <div className="space-y-3">
              {resumes.map((resume) => {
                const isUploaded = Boolean(resume.uploadedFileUrl || resume.uploadedFileName)
                const fileExt = resume.uploadedFileName?.split(".").pop()?.toUpperCase() || "FILE"
                return (
                  <Card
                    key={resume.id}
                    className={`cursor-pointer transition-colors ${
                      selectedResume === resume.id.toString()
                        ? "border-brand bg-blue-50"
                        : "hover:border-slate-400"
                    }`}
                    onClick={() => setSelectedResume(resume.id.toString())}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center gap-4">
                        <RadioGroupItem value={resume.id.toString()} id={`resume-${resume.id}`} />
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="h-12 w-12 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                            <FileText className="h-6 w-6 text-brand" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <Label
                              htmlFor={`resume-${resume.id}`}
                              className="font-medium text-slate-900 cursor-pointer block truncate"
                            >
                              {resume.title}
                            </Label>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              {isUploaded ? (
                                <>
                                  <span className="inline-block text-xs px-2 py-0.5 rounded-full bg-indigo-600 text-white">
                                    Uploaded {fileExt}
                                  </span>
                                  {resume.uploadedFileName && (
                                    <span className="text-xs text-slate-500 truncate max-w-[220px]">
                                      {resume.uploadedFileName}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span
                                  className={`inline-block text-xs px-2 py-0.5 rounded-full ${
                                    TEMPLATE_COLORS[resume.template] ?? "bg-slate-600 text-white"
                                  }`}
                                >
                                  {resume.template}
                                </span>
                              )}
                              {resume.isDefault && (
                                <span className="text-xs text-green-600 font-medium">Default</span>
                              )}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/resumes/${resume.id}/view`)
                            }}
                          >
                            <Eye className="h-4 w-4 mr-2" />
                            Preview
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </RadioGroup>
        )}
      </div>
    </div>
  )
}
