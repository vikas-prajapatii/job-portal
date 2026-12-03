import { useRef, useState } from "react"
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Upload, FileText, X, Loader2 } from "lucide-react"
import { toast } from "sonner"

const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED_EXT = /\.(pdf|doc|docx)$/i

const VISIBILITY_OPTIONS = [
  { value: "PRIVATE",   label: "Private",   desc: "Only visible when you apply" },
  { value: "PUBLIC",    label: "Public",    desc: "Discoverable by employers" },
  { value: "LINK_ONLY", label: "Link Only", desc: "Share via direct link" },
]

function formatFileSize(bytes) {
  if (!bytes) return ""
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function UploadResumeDialog({ open, onClose, onSubmit, isLoading }) {
  const inputRef = useRef(null)
  const [file, setFile]             = useState(null)
  const [title, setTitle]           = useState("")
  const [visibility, setVisibility] = useState("PRIVATE")
  const [isDefault, setIsDefault]   = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  const handleFileSelect = (chosen) => {
    if (!chosen) return
    if (!ALLOWED_EXT.test(chosen.name)) {
      toast.error("Only PDF, DOC, and DOCX files are supported")
      return
    }
    if (chosen.size > MAX_BYTES) {
      toast.error("File size must not exceed 10 MB")
      return
    }
    setFile(chosen)
    if (!title.trim()) {
      setTitle(chosen.name.replace(/\.[^/.]+$/, "").slice(0, 150))
    }
  }

  const reset = () => {
    setFile(null)
    setTitle("")
    setVisibility("PRIVATE")
    setIsDefault(false)
    setIsDragging(false)
  }

  const handleClose = () => {
    reset()
    onClose()
  }

  const handleSubmit = () => {
    if (!file) {
      toast.error("Please select a resume file to upload")
      return
    }
    onSubmit({
      file,
      title: title.trim() || undefined,
      visibility,
      isDefault,
    })
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-brand" />
            Upload Resume
          </DialogTitle>
          <DialogDescription>
            Upload an existing resume file (PDF, DOC, or DOCX up to 10 MB).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Dropzone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setIsDragging(false)
              handleFileSelect(e.dataTransfer.files?.[0])
            }}
            onClick={() => inputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
              isDragging
                ? "border-brand bg-blue-50"
                : "border-slate-300 hover:border-brand/60 hover:bg-slate-50"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => {
                handleFileSelect(e.target.files?.[0])
                e.target.value = ""
              }}
            />

            {file ? (
              <div className="flex items-center justify-between gap-3 text-left bg-blue-50/70 border border-blue-200 rounded-lg p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="h-6 w-6 text-brand shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{file.name}</p>
                    <p className="text-xs text-slate-500">{formatFileSize(file.size)}</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation()
                    setFile(null)
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <>
                <Upload className="h-8 w-8 mx-auto mb-2 text-slate-400" />
                <p className="text-sm font-medium text-slate-700">
                  Click to choose a file or drag and drop
                </p>
                <p className="text-xs text-slate-400 mt-1">PDF, DOC, DOCX · Max 10 MB</p>
              </>
            )}
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <Label>Resume Title</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Backend Engineer Resume"
              maxLength={150}
            />
          </div>

          {/* Visibility */}
          <div>
            <Label className="mb-2 block">Visibility</Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {VISIBILITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setVisibility(opt.value)}
                  className={`p-2.5 rounded-lg border text-left transition-all ${
                    visibility === opt.value
                      ? "border-brand bg-blue-50"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <p className={`text-xs font-semibold ${visibility === opt.value ? "text-blue-700" : "text-slate-800"}`}>
                    {opt.label}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Default toggle */}
          <div className="flex items-center gap-2">
            <Checkbox
              id="upload-resume-default"
              checked={isDefault}
              onCheckedChange={(v) => setIsDefault(Boolean(v))}
            />
            <Label htmlFor="upload-resume-default" className="text-sm font-normal cursor-pointer">
              Set as my default resume
            </Label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isLoading || !file}
            className="bg-brand hover:bg-brand/90"
          >
            {isLoading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Uploading...</> : "Upload Resume"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
