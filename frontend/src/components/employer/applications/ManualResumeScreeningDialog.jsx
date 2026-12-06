import { useEffect, useRef, useState } from "react"
import { useDispatch, useSelector } from "react-redux"
import { toast } from "sonner"
import {
  Upload, FileText, X, Sparkles, Loader2, CheckCircle2, XCircle, AlertCircle, TrendingUp,
} from "lucide-react"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { fetchMyJobs } from "@/store/job/jobThunk"
import { screenResumeManually } from "@/store/application/applicationThunk"
import ScreeningVerdictCard from "./ScreeningVerdictCard"

const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED_EXT = /\.(pdf|doc|docx|txt)$/i

export default function ManualResumeScreeningDialog({ open, onClose }) {
  const dispatch = useDispatch()
  const fileRef = useRef(null)
  const { myJobs } = useSelector(s => s.job)

  const [selectedJobId, setSelectedJobId] = useState("")
  const [file, setFile] = useState(null)
  const [isScreening, setIsScreening] = useState(false)
  const [result, setResult] = useState(null)

  useEffect(() => {
    if (open && !myJobs.length) {
      dispatch(fetchMyJobs())
    }
  }, [open, myJobs.length, dispatch])

  useEffect(() => {
    if (open && !selectedJobId && myJobs.length > 0) {
      setSelectedJobId(String(myJobs[0].id))
    }
  }, [open, myJobs, selectedJobId])

  const handleFileChange = (chosen) => {
    if (!chosen) return
    if (!ALLOWED_EXT.test(chosen.name)) {
      toast.error("Only PDF, DOC, DOCX, and TXT files are supported")
      return
    }
    if (chosen.size > MAX_BYTES) {
      toast.error("Resume file must not exceed 10 MB")
      return
    }
    setFile(chosen)
    setResult(null)
  }

  const handleRun = async () => {
    const job = myJobs.find(j => String(j.id) === selectedJobId)
    if (!job) { toast.error("Please select a job first"); return }
    if (!file) { toast.error("Please upload a resume file first"); return }

    setIsScreening(true)
    setResult(null)
    try {
      const requiredSkills = (job.skills || []).map(s => s.name || s.skillName).filter(Boolean)
      const data = await dispatch(screenResumeManually({
        file,
        jobTitle: job.title,
        jobType: job.jobType,
        experienceLevel: job.experienceLevel,
        jobDescription: [job.description, job.requirements].filter(Boolean).join("\n\n"),
        requiredSkills,
        responsibilities: job.responsibilities,
      })).unwrap()
      setResult(data)
      toast.success("Manual AI resume screening complete!")
    } catch (err) {
      toast.error(typeof err === "string" ? err : "Failed to screen resume")
    } finally {
      setIsScreening(false)
    }
  }

  const resetAndClose = () => {
    setFile(null)
    setResult(null)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={o => !o && resetAndClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Sparkles className="h-4 w-4 text-brand" />
            Manual AI Resume Screening
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1">
          {/* Select target job */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-600">Select Target Job</Label>
            <Select value={selectedJobId} onValueChange={v => { setSelectedJobId(v); setResult(null) }}>
              <SelectTrigger className="border-slate-200 text-sm">
                <SelectValue placeholder={myJobs.length ? "Select a job..." : "No posted jobs found"} />
              </SelectTrigger>
              <SelectContent>
                {myJobs.map(j => (
                  <SelectItem key={j.id} value={String(j.id)}>
                    {j.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Upload resume */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-600">Upload Candidate Resume (PDF, DOC, DOCX, TXT)</Label>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt"
              className="hidden"
              onChange={e => handleFileChange(e.target.files?.[0])}
            />
            {!file ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full rounded-xl border-2 border-dashed border-slate-200 hover:border-brand/50 hover:bg-slate-50 p-6 flex flex-col items-center gap-2 text-center transition-colors"
              >
                <Upload className="h-6 w-6 text-slate-400" />
                <p className="text-sm font-medium text-slate-700">Click to select a candidate resume</p>
                <p className="text-xs text-slate-400">Up to 10 MB</p>
              </button>
            ) : (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                <FileText className="h-5 w-5 text-brand shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{file.name}</p>
                  <p className="text-xs text-slate-400">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => { setFile(null); setResult(null) }}
                >
                  <X className="h-4 w-4 text-slate-400" />
                </Button>
              </div>
            )}
          </div>

          {/* Results */}
          {result && (
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-lg font-extrabold text-slate-900">{result.score}%</p>
                  <p className="text-[11px] text-slate-500">Overall</p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-lg font-bold text-slate-800">{result.skillsMatchScore}%</p>
                  <p className="text-[11px] text-slate-500">Skills</p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-lg font-bold text-slate-800">{result.experienceMatchScore}%</p>
                  <p className="text-[11px] text-slate-500">Experience</p>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <p className="text-lg font-bold text-slate-800">{result.educationMatchScore}%</p>
                  <p className="text-[11px] text-slate-500">Education</p>
                </div>
              </div>

              <ScreeningVerdictCard screening={result} />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {result.matchedSkills?.length > 0 && (
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-semibold text-green-700 mb-2 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Matched Skills
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {result.matchedSkills.map(s => (
                        <Badge key={s} className="text-xs bg-green-100 text-green-700 border-green-200">{s}</Badge>
                      ))}
                    </div>
                  </div>
                )}
                {result.missingSkills?.length > 0 && (
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-semibold text-red-600 mb-2 flex items-center gap-1">
                      <XCircle className="h-3.5 w-3.5" /> Missing Skills
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {result.missingSkills.map(s => (
                        <Badge key={s} className="text-xs bg-red-50 text-red-600 border-red-200">{s}</Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {(result.strengths?.length > 0 || result.concerns?.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {result.strengths?.length > 0 && (
                    <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                      <p className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                        <TrendingUp className="h-3.5 w-3.5 text-green-600" /> Strengths
                      </p>
                      <ul className="space-y-1 text-xs text-slate-600">
                        {result.strengths.map((s, i) => <li key={i}>• {s}</li>)}
                      </ul>
                    </div>
                  )}
                  {result.concerns?.length > 0 && (
                    <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                      <p className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                        <AlertCircle className="h-3.5 w-3.5 text-amber-500" /> Concerns
                      </p>
                      <ul className="space-y-1 text-xs text-slate-600">
                        {result.concerns.map((c, i) => <li key={i}>• {c}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={resetAndClose}>Close</Button>
          <Button
            type="button"
            onClick={handleRun}
            disabled={isScreening || !file || !selectedJobId}
            className="gap-1.5 bg-brand hover:bg-brand/90"
          >
            {isScreening
              ? <><Loader2 className="h-4 w-4 animate-spin" />Screening...</>
              : <><Sparkles className="h-4 w-4" />Run AI Screening</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
