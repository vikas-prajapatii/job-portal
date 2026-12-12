import { useEffect, useRef, useState } from "react"
import { useDispatch, useSelector } from "react-redux"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import {
  Target, Sparkles, Upload, FileText, X, Plus, Loader2,
  CheckCircle2, AlertTriangle, XCircle, BookOpen, Clock, Rocket, Briefcase, AlertCircle,
} from "lucide-react"
import { toast } from "sonner"
import { fetchMyResumes, fetchResumeById } from "@/store/resume/resumeThunk"
import { fetchJobs } from "@/store/job/jobThunk"
import { analyzeSkillsGap, analyzeSkillsGapFromFile } from "@/store/ai/aiThunk"
import { clearSkillsGap } from "@/store/ai/aiSlice"
import { fetchUploadedResumeAsFile, serializeResume } from "@/utils/serializeResume"
import AiGenerationLoader from "@/components/ui/AiGenerationLoader"

const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED_EXT = /\.(pdf|doc|docx|txt)$/i

const READINESS_BADGE = {
  "Ready":             "bg-emerald-100 text-emerald-700 border-emerald-200",
  "Partially Ready":   "bg-amber-100 text-amber-700 border-amber-200",
  "Needs Development": "bg-rose-100 text-rose-700 border-rose-200",
}

const PRIORITY_BADGE = {
  HIGH:   "bg-red-100 text-red-700 border-red-200",
  MEDIUM: "bg-amber-100 text-amber-700 border-amber-200",
  LOW:    "bg-emerald-100 text-emerald-700 border-emerald-200",
}

const EXP_LEVELS = [
  { value: "", label: "Any Level" },
  { value: "ENTRY_LEVEL", label: "Entry Level (0-1 yrs)" },
  { value: "JUNIOR", label: "Junior (1-3 yrs)" },
  { value: "MID_LEVEL", label: "Mid-Level (3-5 yrs)" },
  { value: "SENIOR_LEVEL", label: "Senior (5+ yrs)" },
  { value: "LEAD", label: "Lead / Principal" },
]

function SkillTagInput({ label, placeholder, skills, setSkills, chipClassName = "" }) {
  const [draft, setDraft] = useState("")

  const addSkill = (raw) => {
    const parts = raw.split(",").map((s) => s.trim()).filter(Boolean)
    if (!parts.length) return
    const existingLower = new Set(skills.map((s) => s.toLowerCase()))
    const next = [...skills]
    for (const part of parts) {
      if (!existingLower.has(part.toLowerCase())) {
        next.push(part)
        existingLower.add(part.toLowerCase())
      }
    }
    setSkills(next)
    setDraft("")
  }

  return (
    <div className="space-y-2">
      <Label className="text-xs font-semibold text-slate-600">{label}</Label>
      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault()
              addSkill(draft)
            }
          }}
          placeholder={placeholder}
        />
        <Button type="button" variant="outline" size="sm" className="shrink-0 h-9" onClick={() => addSkill(draft)}>
          <Plus className="h-4 w-4 mr-1" />
          Add
        </Button>
      </div>
      {skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {skills.map((skill) => (
            <Badge key={skill} variant="secondary" className={`gap-1 pr-1.5 ${chipClassName}`}>
              {skill}
              <button
                type="button"
                onClick={() => setSkills(skills.filter((s) => s !== skill))}
                className="rounded-full hover:bg-black/10 p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

export default function SkillGapAnalyzer() {
  const dispatch = useDispatch()
  const fileInputRef = useRef(null)

  const { resumes } = useSelector((s) => s.resume)
  const { jobs } = useSelector((s) => s.job)
  const { skillsGap: result, isAnalyzingSkillsGap, error: aiError } = useSelector((s) => s.ai)

  // Candidate profile state
  const [file, setFile]                         = useState(null)
  const [selectedResumeId, setSelectedResumeId] = useState("")
  const [candidateSkills, setCandidateSkills]   = useState([])
  const [isDragging, setIsDragging]             = useState(false)

  // Target role state
  const [selectedJobId, setSelectedJobId]       = useState("")
  const [jobTitle, setJobTitle]                 = useState("")
  const [experienceLevel, setExperienceLevel]   = useState("")
  const [requiredSkills, setRequiredSkills]     = useState([])
  const [jobDescription, setJobDescription]     = useState("")
  const [showJd, setShowJd]                     = useState(false)
  const [isPreparing, setIsPreparing]           = useState(false)

  useEffect(() => {
    dispatch(fetchMyResumes())
    dispatch(fetchJobs())
    return () => { dispatch(clearSkillsGap()) }
  }, [dispatch])

  const handleFilePick = (chosen) => {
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
    setSelectedResumeId("")
  }

  const handleSavedResumeChange = async (idStr) => {
    setSelectedResumeId(idStr)
    if (!idStr) return
    setFile(null)

    const action = await dispatch(fetchResumeById(Number(idStr)))
    const full = action.payload?.data ?? action.payload
    if (full?.skills?.length) {
      const names = full.skills.map((s) => s.skillName || s.name).filter(Boolean)
      setCandidateSkills((prev) => {
        const merged = new Set([...prev.map((x) => x.toLowerCase())])
        const out = [...prev]
        names.forEach((n) => {
          if (!merged.has(n.toLowerCase())) {
            out.push(n)
            merged.add(n.toLowerCase())
          }
        })
        return out
      })
    }
  }

  const handleJobSelect = (idStr) => {
    setSelectedJobId(idStr)
    if (!idStr) return
    const job = jobs.find((j) => j.id.toString() === idStr)
    if (!job) return
    setJobTitle(job.title || "")
    setExperienceLevel(job.experienceLevel || "")
    setRequiredSkills(job.skills?.map((s) => s.name).filter(Boolean) || [])
    const combinedDesc = [job.description, job.requirements].filter(Boolean).join("\n\n")
    setJobDescription(combinedDesc)
    if (combinedDesc) setShowJd(true)
  }

  const handleAnalyze = async () => {
    if (!jobTitle.trim()) {
      toast.error("Please enter a target job title or select a job from the portal")
      return
    }
    if (!file && !selectedResumeId && candidateSkills.length === 0) {
      toast.error("Please add your skills, upload a resume, or select a saved resume")
      return
    }

    dispatch(clearSkillsGap())
    try {
      if (file) {
        await dispatch(analyzeSkillsGapFromFile({
          file,
          jobTitle,
          experienceLevel,
          jobDescription,
          candidateSkills,
          requiredSkills,
        })).unwrap()
      } else if (selectedResumeId) {
        setIsPreparing(true)
        const action = await dispatch(fetchResumeById(Number(selectedResumeId)))
        const fullResume = action.payload?.data ?? action.payload
        if (!fullResume) throw new Error("Failed to load selected resume")

        if (fullResume.uploadedFileUrl) {
          const uploadedFile = await fetchUploadedResumeAsFile(fullResume)
          setIsPreparing(false)
          await dispatch(analyzeSkillsGapFromFile({
            file: uploadedFile,
            jobTitle,
            experienceLevel,
            jobDescription,
            candidateSkills,
            requiredSkills,
          })).unwrap()
        } else {
          const resumeContent = serializeResume(fullResume)
          setIsPreparing(false)
          await dispatch(analyzeSkillsGap({
            jobTitle: jobTitle.trim(),
            experienceLevel: experienceLevel || null,
            jobDescription: jobDescription.trim() || null,
            resumeContent: resumeContent || null,
            candidateSkills,
            requiredSkills,
          })).unwrap()
        }
      } else {
        await dispatch(analyzeSkillsGap({
          jobTitle: jobTitle.trim(),
          experienceLevel: experienceLevel || null,
          jobDescription: jobDescription.trim() || null,
          candidateSkills,
          requiredSkills,
        })).unwrap()
      }
      toast.success("Skill gap analysis complete!")
    } catch (err) {
      setIsPreparing(false)
      toast.error(typeof err === "string" ? err : err?.message || "Failed to analyze skills gap")
    }
  }

  const isBusy = isPreparing || isAnalyzingSkillsGap
  const readinessScore = result?.readinessScore ?? 0

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
              <Target className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 mb-1">Skill Gap Analyzer</h2>
              <p className="text-slate-700 text-sm">
                Benchmark your resume or current skills against any target role or live job posting. Get an ATS readiness
                score, exact missing skills, a prioritized learning roadmap, and portfolio project ideas.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Two-Column Input Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Your Current Profile */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4 text-emerald-600" />
              1. Your Skills & Resume
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
              className="hidden"
              onChange={(e) => {
                handleFilePick(e.target.files?.[0])
                e.target.value = ""
              }}
            />

            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setIsDragging(false)
                handleFilePick(e.dataTransfer.files?.[0])
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors ${
                isDragging ? "border-emerald-500 bg-emerald-50" : "border-slate-300 hover:border-emerald-400 hover:bg-slate-50"
              }`}
            >
              {file ? (
                <div className="flex items-center justify-between gap-2 text-left bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="h-5 w-5 text-emerald-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{file.name}</p>
                      <p className="text-xs text-slate-500">{(file.size / 1024).toFixed(1)} KB</p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={(e) => { e.stopPropagation(); setFile(null) }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="py-2">
                  <Upload className="h-6 w-6 mx-auto mb-1.5 text-slate-400" />
                  <p className="text-xs font-medium text-slate-700">
                    Upload resume file (PDF, DOC, DOCX, TXT)
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Optional · AI will auto-extract your skills</p>
                </div>
              )}
            </div>

            {resumes.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="gap-saved-resume" className="text-xs font-semibold text-slate-600">
                  Or Use a Saved Resume
                </Label>
                <select
                  id="gap-saved-resume"
                  value={selectedResumeId}
                  onChange={(e) => handleSavedResumeChange(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                >
                  <option value="">-- Select from My Resumes --</option>
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}{r.uploadedFileName ? ` (${r.uploadedFileName})` : ` (${r.template})`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <SkillTagInput
              label="Your Current Skills (press Enter or comma to add)"
              placeholder="e.g. Java, Spring Boot, React, PostgreSQL..."
              skills={candidateSkills}
              setSkills={setCandidateSkills}
            />
          </CardContent>
        </Card>

        {/* Right: Target Role / Job */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-emerald-600" />
              2. Target Role or Job Posting
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {jobs.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="gap-live-job" className="text-xs font-semibold text-slate-600">
                  Benchmark Against a Live Job (optional)
                </Label>
                <select
                  id="gap-live-job"
                  value={selectedJobId}
                  onChange={(e) => handleJobSelect(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                >
                  <option value="">-- Or enter any custom target role below --</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}{j.company?.name ? ` · ${j.company.name}` : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="gap-job-title" className="text-xs font-semibold text-slate-600">
                  Target Job Title <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="gap-job-title"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Senior Java Backend Engineer"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gap-exp-level" className="text-xs font-semibold text-slate-600">
                  Target Experience Level
                </Label>
                <select
                  id="gap-exp-level"
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                >
                  {EXP_LEVELS.map((l) => (
                    <option key={l.value} value={l.value}>{l.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <SkillTagInput
              label="Required Skills (optional — AI infers industry standards if left blank)"
              placeholder="e.g. Kubernetes, Kafka, Redis, System Design..."
              skills={requiredSkills}
              setSkills={setRequiredSkills}
            />

            <div>
              <button
                type="button"
                onClick={() => setShowJd((v) => !v)}
                className="text-xs font-medium text-emerald-700 hover:underline"
              >
                {showJd ? "− Hide Job Description" : "+ Paste Job Description (optional)"}
              </button>
              {showJd && (
                <Textarea
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste the job description or key requirements here..."
                  rows={3}
                  className="mt-2 text-sm"
                />
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Run CTA */}
      <div className="flex justify-end">
        <Button
          onClick={handleAnalyze}
          disabled={isBusy}
          size="lg"
          className="bg-emerald-600 hover:bg-emerald-700 w-full sm:w-auto"
        >
          {isBusy
            ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Analyzing Skill Gap...</>
            : <><Sparkles className="h-4 w-4 mr-2" />Analyze Skill Gap</>}
        </Button>
      </div>

      {isBusy && (
        <AiGenerationLoader
          variant="skills"
          theme="emerald"
          title={isPreparing ? "Extracting skills from your resume" : "AI is mapping your skill gap"}
          stepIntervalMs={950}
          steps={[
            "Reading candidate skills & experience…",
            "Comparing against target role requirements…",
            "Identifying high-priority missing skills…",
            "Building learning roadmap & project ideas…",
          ]}
        />
      )}

      {/* Error */}
      {aiError && !isBusy && !result && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-4 flex items-center gap-3 text-sm text-red-700">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{aiError}</span>
          </CardContent>
        </Card>
      )}

      {/* Results Dashboard */}
      {!isBusy && result && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
          {/* Executive Readiness Score */}
          <Card>
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-lg font-bold text-slate-900">Role Readiness Assessment</h3>
                    {result.overallReadiness && (
                      <Badge
                        variant="outline"
                        className={READINESS_BADGE[result.overallReadiness] || "bg-slate-100 text-slate-700"}
                      >
                        {result.overallReadiness}
                      </Badge>
                    )}
                  </div>
                  {result.summary && (
                    <p className="text-sm text-slate-600 leading-relaxed">{result.summary}</p>
                  )}
                </div>

                <div className="shrink-0 text-center bg-emerald-50 border border-emerald-200 rounded-xl px-6 py-4 min-w-[160px]">
                  <div className="text-3xl font-bold text-emerald-700">{readinessScore}/100</div>
                  <p className="text-xs font-medium text-emerald-800 mt-0.5">Readiness Score</p>
                  <Progress value={readinessScore} className="h-1.5 mt-2" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 3-Column Skill Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="border-emerald-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-emerald-800 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Matched Skills ({result.matchedSkills?.length || 0})
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {result.matchedSkills?.length ? (
                  result.matchedSkills.map((s) => (
                    <Badge key={s} className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">{s}</Badge>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">No direct matches detected</p>
                )}
              </CardContent>
            </Card>

            <Card className="border-amber-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-amber-800 flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Partial / Transferable ({result.partialMatch?.length || 0})
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {result.partialMatch?.length ? (
                  result.partialMatch.map((s) => (
                    <Badge key={s} className="bg-amber-100 text-amber-800 hover:bg-amber-100">{s}</Badge>
                  ))
                ) : (
                  <p className="text-xs text-slate-400">None identified</p>
                )}
              </CardContent>
            </Card>

            <Card className="border-rose-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-rose-800 flex items-center gap-1.5">
                  <XCircle className="h-4 w-4 text-rose-600" />
                  Missing Skills ({result.missingSkills?.length || 0})
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {result.missingSkills?.length ? (
                  result.missingSkills.map((s) => (
                    <Badge key={s} className="bg-rose-100 text-rose-800 hover:bg-rose-100">{s}</Badge>
                  ))
                ) : (
                  <p className="text-xs text-emerald-600 font-medium">No critical skill gaps!</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Priority Order + Learning Roadmap */}
          {result.learningRecommendations?.length > 0 && (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-emerald-600" />
                    Prioritized Upskilling Roadmap
                  </CardTitle>
                  {result.prioritySkillsToLearn?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span className="font-medium">Learn in order:</span>
                      {result.prioritySkillsToLearn.map((s, idx) => (
                        <Badge key={s} variant="outline" className="text-xs">
                          {idx + 1}. {s}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {result.learningRecommendations.map((rec, idx) => {
                  const prio = (rec.priority || "MEDIUM").toUpperCase()
                  return (
                    <div key={idx} className="rounded-xl border border-slate-200 p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{rec.skill}</span>
                        <div className="flex items-center gap-2">
                          {rec.estimatedTime && (
                            <Badge variant="outline" className="text-xs gap-1 text-slate-600">
                              <Clock className="h-3 w-3" />
                              {rec.estimatedTime}
                            </Badge>
                          )}
                          <Badge variant="outline" className={`text-xs ${PRIORITY_BADGE[prio] || PRIORITY_BADGE.MEDIUM}`}>
                            {prio}
                          </Badge>
                        </div>
                      </div>
                      {rec.why && (
                        <p className="text-sm text-slate-600">
                          <span className="font-medium text-slate-800">Why it matters: </span>
                          {rec.why}
                        </p>
                      )}
                      {rec.howToLearn && (
                        <p className="text-sm text-emerald-800 bg-emerald-50/70 rounded-lg p-2.5">
                          <span className="font-semibold">Action Plan: </span>
                          {rec.howToLearn}
                        </p>
                      )}
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          )}

          {/* Hands-on Portfolio Projects */}
          {result.projectIdeas?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Rocket className="h-4 w-4 text-emerald-600" />
                  Recommended Portfolio Projects to Bridge Gaps
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {result.projectIdeas.map((idea, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-700">
                    <span className="h-6 w-6 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span>{idea}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Benchmark Reference */}
          {(result.extractedCandidateSkills?.length > 0 || result.targetRoleSkills?.length > 0) && (
            <Card>
              <CardContent className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                {result.extractedCandidateSkills?.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                      Skills Detected in Your Profile
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {result.extractedCandidateSkills.map((s) => (
                        <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>
                      ))}
                    </div>
                  </div>
                )}
                {result.targetRoleSkills?.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                      Target Role Benchmark Skills
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {result.targetRoleSkills.map((s) => (
                        <Badge key={s} variant="outline" className="text-xs">{s}</Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
