import { useEffect, useMemo, useRef, useState } from "react"
import { useDispatch, useSelector } from "react-redux"
import { Link } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  TrendingUp, Sparkles, Upload, FileText, X, Plus, Loader2,
  MapPin, Briefcase, Building2, CheckCircle2, AlertCircle, ArrowUpRight, IndianRupee,
} from "lucide-react"
import { toast } from "sonner"
import { fetchMyResumes, fetchResumeById } from "@/store/resume/resumeThunk"
import { fetchJobs } from "@/store/job/jobThunk"
import { getJobMatchRecommendations, getJobMatchRecommendationsFromFile } from "@/store/ai/aiThunk"
import { clearJobRecommendations } from "@/store/ai/aiSlice"
import { fetchUploadedResumeAsFile, serializeResume } from "@/utils/serializeResume"
import AiGenerationLoader from "@/components/ui/AiGenerationLoader"

const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED_EXT = /\.(pdf|doc|docx|txt)$/i

const WORK_MODES = ["REMOTE", "HYBRID", "ON_SITE"]
const JOB_TYPES = ["FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP", "FREELANCE"]
const EXP_LEVELS = [
  { value: "", label: "Any / Infer from Resume" },
  { value: "ENTRY_LEVEL", label: "Entry Level" },
  { value: "JUNIOR", label: "Junior" },
  { value: "MID_LEVEL", label: "Mid-Level" },
  { value: "SENIOR_LEVEL", label: "Senior" },
  { value: "LEAD", label: "Lead" },
]

const TIER_STYLE = {
  STRONG_MATCH: { label: "Strong Match", cls: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  GOOD_MATCH:   { label: "Good Match",   cls: "bg-blue-100 text-blue-700 border-blue-200" },
  STRETCH_ROLE: { label: "Stretch Role", cls: "bg-amber-100 text-amber-700 border-amber-200" },
  LOW_MATCH:    { label: "Low Match",    cls: "bg-slate-100 text-slate-600 border-slate-200" },
}

function fmtEnum(v) {
  return (v || "").replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
}

function toJobSummaryInput(job) {
  return {
    id: job.id,
    title: job.title,
    companyName: job.company?.name || "",
    location: [job.city, job.state, job.country].filter(Boolean).join(", "),
    workMode: job.workMode || null,
    jobType: job.jobType || null,
    experienceLevel: job.experienceLevel || null,
    minSalary: job.minSalary != null ? Math.round(Number(job.minSalary)) : null,
    maxSalary: job.maxSalary != null ? Math.round(Number(job.maxSalary)) : null,
    currency: job.currency || null,
    skills: job.skills?.map((s) => s.name).filter(Boolean) || [],
    description: [job.description, job.requirements].filter(Boolean).join("\n"),
  }
}

export default function JobMatchRecommendations() {
  const dispatch = useDispatch()
  const fileInputRef = useRef(null)

  const { resumes } = useSelector((s) => s.resume)
  const { jobs, jobsLoading } = useSelector((s) => s.job)
  const { jobRecommendations: result, isGettingJobRecommendations, error: aiError } = useSelector((s) => s.ai)

  const [file, setFile]                         = useState(null)
  const [selectedResumeId, setSelectedResumeId] = useState("")
  const [skills, setSkills]                     = useState([])
  const [skillDraft, setSkillDraft]             = useState("")
  const [expLevel, setExpLevel]                 = useState("")
  const [workModes, setWorkModes]               = useState([])
  const [jobTypes, setJobTypes]                 = useState([])
  const [minSalary, setMinSalary]               = useState("")
  const [location, setLocation]                 = useState("")
  const [tierFilter, setTierFilter]             = useState("ALL")
  const [isDragging, setIsDragging]             = useState(false)
  const [isPreparing, setIsPreparing]           = useState(false)

  useEffect(() => {
    dispatch(fetchMyResumes())
    dispatch(fetchJobs())
    return () => { dispatch(clearJobRecommendations()) }
  }, [dispatch])

  const jobMap = useMemo(() => {
    const map = new Map()
    jobs.forEach((j) => map.set(Number(j.id), j))
    return map
  }, [jobs])

  const addSkill = (raw) => {
    const parts = raw.split(",").map((s) => s.trim()).filter(Boolean)
    if (!parts.length) return
    const existing = new Set(skills.map((s) => s.toLowerCase()))
    const next = [...skills]
    parts.forEach((p) => {
      if (!existing.has(p.toLowerCase())) {
        next.push(p)
        existing.add(p.toLowerCase())
      }
    })
    setSkills(next)
    setSkillDraft("")
  }

  const toggleItem = (list, setList, val) => {
    setList(list.includes(val) ? list.filter((x) => x !== val) : [...list, val])
  }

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
      setSkills((prev) => {
        const seen = new Set(prev.map((x) => x.toLowerCase()))
        const out = [...prev]
        names.forEach((n) => {
          if (!seen.has(n.toLowerCase())) {
            out.push(n)
            seen.add(n.toLowerCase())
          }
        })
        return out
      })
    }
  }

  const handleMatch = async () => {
    if (!file && !selectedResumeId && skills.length === 0) {
      toast.error("Please upload a resume, select a saved resume, or add your skills")
      return
    }
    if (jobs.length === 0) {
      toast.error("No open jobs found in the portal to match against right now")
      return
    }

    dispatch(clearJobRecommendations())
    const basePayload = {
      candidateSkills: skills,
      candidateExperienceLevel: expLevel || null,
      preferredWorkModes: workModes,
      preferredJobTypes: jobTypes,
      minSalary: minSalary ? Number(minSalary) : null,
      preferredLocation: location.trim() || null,
      jobs: jobs.slice(0, 20).map(toJobSummaryInput),
    }

    try {
      if (file) {
        await dispatch(getJobMatchRecommendationsFromFile({ file, payload: basePayload })).unwrap()
      } else if (selectedResumeId) {
        setIsPreparing(true)
        const action = await dispatch(fetchResumeById(Number(selectedResumeId)))
        const fullResume = action.payload?.data ?? action.payload
        if (!fullResume) throw new Error("Failed to load selected resume")

        if (fullResume.uploadedFileUrl) {
          const uploadedFile = await fetchUploadedResumeAsFile(fullResume)
          setIsPreparing(false)
          await dispatch(getJobMatchRecommendationsFromFile({ file: uploadedFile, payload: basePayload })).unwrap()
        } else {
          const resumeContent = serializeResume(fullResume)
          setIsPreparing(false)
          await dispatch(getJobMatchRecommendations({ ...basePayload, resumeContent })).unwrap()
        }
      } else {
        await dispatch(getJobMatchRecommendations(basePayload)).unwrap()
      }
      toast.success("Job recommendations ready!")
    } catch (err) {
      setIsPreparing(false)
      toast.error(typeof err === "string" ? err : err?.message || "Failed to match jobs")
    }
  }

  const isBusy = isPreparing || isGettingJobRecommendations
  const rankedJobs = result?.rankedJobs || []
  const filteredJobs = rankedJobs.filter((item) => {
    if (tierFilter === "STRONG") return item.matchScore >= 75
    if (tierFilter === "GOOD") return item.matchScore >= 50
    return true
  })

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <Card className="border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-lg bg-orange-600 flex items-center justify-center shrink-0">
              <TrendingUp className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 mb-1">Job Match Recommendations</h2>
              <p className="text-slate-700 text-sm">
                AI evaluates your resume, technical stack, and job preferences against all{" "}
                <span className="font-semibold">{jobs.length} live open job(s)</span> on NoirHire to rank your best-fit roles.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Configuration Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Resume & Skills */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4 text-orange-600" />
              1. Your Profile & Skills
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
                isDragging ? "border-orange-500 bg-orange-50" : "border-slate-300 hover:border-orange-400 hover:bg-slate-50"
              }`}
            >
              {file ? (
                <div className="flex items-center justify-between gap-2 text-left bg-orange-50 border border-orange-200 rounded-lg p-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="h-5 w-5 text-orange-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{file.name}</p>
                      <p className="text-xs text-slate-500">{(file.size / 1024).toFixed(1)} KB</p>
                    </div>
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setFile(null) }}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="py-2">
                  <Upload className="h-6 w-6 mx-auto mb-1.5 text-slate-400" />
                  <p className="text-xs font-medium text-slate-700">Upload resume (PDF, DOC, DOCX, TXT)</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Optional · AI extracts skills & experience automatically</p>
                </div>
              )}
            </div>

            {resumes.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="match-saved-resume" className="text-xs font-semibold text-slate-600">
                  Or Choose a Saved Resume
                </Label>
                <select
                  id="match-saved-resume"
                  value={selectedResumeId}
                  onChange={(e) => handleSavedResumeChange(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800"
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

            <div className="space-y-2">
              <Label className="text-xs font-semibold text-slate-600">Skills (optional if resume selected)</Label>
              <div className="flex gap-2">
                <Input
                  value={skillDraft}
                  onChange={(e) => setSkillDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault()
                      addSkill(skillDraft)
                    }
                  }}
                  placeholder="e.g. Java, Spring Boot, React..."
                />
                <Button type="button" variant="outline" size="sm" className="h-9 shrink-0" onClick={() => addSkill(skillDraft)}>
                  <Plus className="h-4 w-4 mr-1" />Add
                </Button>
              </div>
              {skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {skills.map((s) => (
                    <Badge key={s} variant="secondary" className="gap-1 pr-1.5">
                      {s}
                      <button type="button" onClick={() => setSkills(skills.filter((x) => x !== s))} className="hover:bg-black/10 rounded-full p-0.5">
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Right: Job Preferences */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-orange-600" />
              2. Career Preferences (Optional)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="match-exp" className="text-xs font-semibold text-slate-600">Experience Level</Label>
                <select
                  id="match-exp"
                  value={expLevel}
                  onChange={(e) => setExpLevel(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800"
                >
                  {EXP_LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="match-loc" className="text-xs font-semibold text-slate-600">Preferred Location</Label>
                <Input
                  id="match-loc"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Noida, Bangalore, Remote"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="match-salary" className="text-xs font-semibold text-slate-600">Minimum Expected Salary</Label>
              <Input
                id="match-salary"
                type="number"
                value={minSalary}
                onChange={(e) => setMinSalary(e.target.value)}
                placeholder="e.g. 50000"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Preferred Work Modes</Label>
              <div className="flex flex-wrap gap-2">
                {WORK_MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleItem(workModes, setWorkModes, m)}
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                      workModes.includes(m)
                        ? "bg-orange-600 text-white border-orange-600"
                        : "border-slate-200 text-slate-600 hover:border-orange-300"
                    }`}
                  >
                    {fmtEnum(m)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Preferred Job Types</Label>
              <div className="flex flex-wrap gap-2">
                {JOB_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleItem(jobTypes, setJobTypes, t)}
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                      jobTypes.includes(t)
                        ? "bg-orange-600 text-white border-orange-600"
                        : "border-slate-200 text-slate-600 hover:border-orange-300"
                    }`}
                  >
                    {fmtEnum(t)}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Run Match CTA */}
      <div className="flex justify-end">
        <Button
          onClick={handleMatch}
          disabled={isBusy || jobsLoading}
          size="lg"
          className="bg-orange-600 hover:bg-orange-700 w-full sm:w-auto"
        >
          {isBusy
            ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Ranking Best Jobs...</>
            : <><Sparkles className="h-4 w-4 mr-2" />Find Best Job Matches</>}
        </Button>
      </div>

      {isBusy && (
        <AiGenerationLoader
          variant="matches"
          theme="orange"
          title={isPreparing ? "Loading your resume profile" : "AI is scoring & ranking open jobs"}
          stepIntervalMs={950}
          steps={[
            "Analyzing candidate profile & stack…",
            `Evaluating ${jobs.length} live job postings…`,
            "Scoring skills, salary & work mode fit…",
            "Ranking your best-fit career matches…",
          ]}
        />
      )}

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
          {/* Profile Summary & Suggested Career Tracks */}
          <Card>
            <CardContent className="p-5 space-y-4">
              {result.candidateProfileSummary && (
                <div>
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-1">
                    AI Candidate Profile Summary
                  </h3>
                  <p className="text-sm text-slate-600">{result.candidateProfileSummary}</p>
                </div>
              )}

              {result.detectedSkills?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-2">Detected Skills</p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.detectedSkills.map((s) => (
                      <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>
                    ))}
                  </div>
                </div>
              )}

              {result.recommendedRoles?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-2">Top Recommended Role Tracks</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {result.recommendedRoles.map((r, idx) => (
                      <div key={idx} className="rounded-lg border border-slate-200 p-3 bg-slate-50/70">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">{r.roleTitle}</span>
                          <Badge variant="outline" className="text-[11px]">{r.fitLevel}</Badge>
                        </div>
                        {r.reason && <p className="text-xs text-slate-500 mt-1">{r.reason}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-slate-900">
              Ranked Open Jobs ({filteredJobs.length})
            </h3>
            <div className="flex gap-2">
              {[
                { key: "ALL", label: `All (${rankedJobs.length})` },
                { key: "STRONG", label: `Strong Fit 75%+ (${rankedJobs.filter((j) => j.matchScore >= 75).length})` },
                { key: "GOOD", label: `Good Fit 50%+ (${rankedJobs.filter((j) => j.matchScore >= 50).length})` },
              ].map((t) => (
                <Button
                  key={t.key}
                  size="sm"
                  variant={tierFilter === t.key ? "default" : "outline"}
                  className={tierFilter === t.key ? "bg-orange-600 hover:bg-orange-700" : ""}
                  onClick={() => setTierFilter(t.key)}
                >
                  {t.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Ranked Job Cards */}
          {filteredJobs.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-slate-500">
                No jobs matched this score filter. Switch to &quot;All&quot; to see every ranked listing.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {filteredJobs.map((match) => {
                const liveJob = jobMap.get(Number(match.jobId))
                const tier = TIER_STYLE[match.recommendationTier] || TIER_STYLE.GOOD_MATCH
                const loc = liveJob ? [liveJob.city, liveJob.state, liveJob.country].filter(Boolean).join(", ") : ""

                return (
                  <Card key={`${match.jobId}-${match.jobTitle}`} className="border-slate-200 hover:shadow-md transition-shadow">
                    <CardContent className="p-5 space-y-4">
                      {/* Header Row */}
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-base font-bold text-slate-900">
                              {liveJob?.title || match.jobTitle}
                            </h4>
                            <Badge variant="outline" className={`text-xs ${tier.cls}`}>
                              {match.matchScore}% · {tier.label}
                            </Badge>
                          </div>

                          {liveJob && (
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                              <span className="flex items-center gap-1 font-medium text-slate-700">
                                <Building2 className="h-3.5 w-3.5" />
                                {liveJob.company?.name || `Company #${liveJob.companyId}`}
                                {liveJob.company?.verified && <CheckCircle2 className="h-3 w-3 text-blue-500" />}
                              </span>
                              {loc && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{loc}</span>}
                              {liveJob.workMode && <span>{fmtEnum(liveJob.workMode)}</span>}
                              {liveJob.jobType && <span>{fmtEnum(liveJob.jobType)}</span>}
                              {(liveJob.minSalary || liveJob.maxSalary) && (
                                <span className="flex items-center gap-0.5 text-emerald-700 font-medium">
                                  <IndianRupee className="h-3 w-3" />
                                  {liveJob.minSalary ?? "?"} - {liveJob.maxSalary ?? "?"} {liveJob.currency || ""}
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {liveJob && (
                          <div className="flex items-center gap-2 shrink-0">
                            <Button size="sm" variant="outline" asChild>
                              <Link to={`/jobs/${liveJob.id}`}>
                                View <ArrowUpRight className="h-3.5 w-3.5 ml-1" />
                              </Link>
                            </Button>
                            <Button size="sm" className="bg-brand hover:bg-brand/90" asChild>
                              <Link to={`/apply/${liveJob.id}`}>Apply Now</Link>
                            </Button>
                          </div>
                        )}
                      </div>

                      <Progress value={match.matchScore} className="h-1.5" />

                      {match.whyItFits && (
                        <p className="text-sm text-slate-600">{match.whyItFits}</p>
                      )}

                      {/* Matched vs Missing Skills */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        {match.matchedSkills?.length > 0 && (
                          <div className="space-y-1">
                            <span className="font-semibold text-emerald-800">Matched Skills</span>
                            <div className="flex flex-wrap gap-1">
                              {match.matchedSkills.map((s) => (
                                <Badge key={s} className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 text-[11px]">{s}</Badge>
                              ))}
                            </div>
                          </div>
                        )}
                        {match.missingSkills?.length > 0 && (
                          <div className="space-y-1">
                            <span className="font-semibold text-rose-800">Missing Skills</span>
                            <div className="flex flex-wrap gap-1">
                              {match.missingSkills.map((s) => (
                                <Badge key={s} className="bg-rose-100 text-rose-800 hover:bg-rose-100 text-[11px]">{s}</Badge>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Preference Criteria */}
                      {(match.matchedCriteria?.length > 0 || match.unmatchedCriteria?.length > 0) && (
                        <div className="flex flex-wrap gap-2 text-[11px] pt-1">
                          {match.matchedCriteria?.map((c, idx) => (
                            <span key={`m-${idx}`} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              ✓ {c}
                            </span>
                          ))}
                          {match.unmatchedCriteria?.map((c, idx) => (
                            <span key={`u-${idx}`} className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                              ! {c}
                            </span>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
