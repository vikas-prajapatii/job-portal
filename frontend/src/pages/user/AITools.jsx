import { useState, useEffect, useRef } from "react"
import { useDispatch, useSelector } from "react-redux"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Sparkles, FileText, PenTool, Target, TrendingUp, Upload, Copy,
  BrainCircuit, ChevronRight, Loader2, X, AlertCircle, CheckCircle2,
} from "lucide-react"
import { toast } from "sonner"
import { fetchMyResumes, fetchResumeById } from "@/store/resume/resumeThunk"
import { analyzeResumeFile, analyzeResumeText } from "@/store/ai/aiThunk"
import { clearResumeAnalysis } from "@/store/ai/aiSlice"
import { fetchUploadedResumeAsFile, serializeResume } from "@/utils/serializeResume"
import CareerFeedbackDialog from "@/components/user/resumes/CareerFeedbackDialog"
import SkillGapAnalyzer from "@/components/user/ai/SkillGapAnalyzer"
import JobMatchRecommendations from "@/components/user/ai/JobMatchRecommendations"
import AiGenerationLoader from "@/components/ui/AiGenerationLoader"

const aiTools = [
  {
    id: "resume-analyzer",
    name: "Resume Analyzer",
    description: "Get AI-powered feedback on your resume to improve your chances",
    icon: FileText,
    color: "blue",
  },
  {
    id: "cover-letter",
    name: "Cover Letter Builder",
    description: "Generate professional cover letters tailored to specific jobs",
    icon: PenTool,
    color: "purple",
  },
  {
    id: "skill-gap",
    name: "Skill Gap Analyzer",
    description: "Identify skills you need to develop for your dream job",
    icon: Target,
    color: "green",
  },
  {
    id: "job-match",
    name: "Job Match Recommendations",
    description: "Get personalized job recommendations based on your profile",
    icon: TrendingUp,
    color: "orange",
  },
  {
    id: "career-feedback",
    name: "AI Career Feedback Engine",
    description: "Find out why you're not getting shortlisted, what to improve, and which jobs to target",
    icon: BrainCircuit,
    color: "violet",
  },
]

export default function AITools() {
  const [selectedTool, setSelectedTool] = useState(null)

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <div className="h-10 w-10 rounded-lg bg-brand flex items-center justify-center">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900">AI-Powered Tools</h1>
        </div>
        <p className="text-slate-600">
          Leverage AI to enhance your job search and improve your application success rate
        </p>
      </div>

      {!selectedTool ? (
        /* Tool Selection Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {aiTools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} onSelect={() => setSelectedTool(tool.id)} />
          ))}
        </div>
      ) : (
        /* Selected Tool Interface */
        <div>
          <Button variant="ghost" onClick={() => setSelectedTool(null)} className="mb-6">
            ← Back to Tools
          </Button>
          {selectedTool === "resume-analyzer" && <ResumeAnalyzer />}
          {selectedTool === "cover-letter" && <CoverLetterBuilder />}
          {selectedTool === "skill-gap" && <SkillGapAnalyzer />}
          {selectedTool === "job-match" && <JobMatchRecommendations />}
          {selectedTool === "career-feedback" && <CareerFeedbackTool />}
        </div>
      )}
    </div>
  )
}

function ToolCard({ tool, onSelect }) {
  const Icon = tool.icon
  const colorClasses = {
    blue:   "bg-blue-100 text-brand",
    purple: "bg-purple-100 text-purple-600",
    green:  "bg-green-100 text-green-600",
    orange: "bg-orange-100 text-orange-600",
    violet: "bg-violet-100 text-violet-600",
  }

  return (
    <Card className="hover:shadow-md transition-shadow cursor-pointer" onClick={onSelect}>
      <CardContent className="p-6">
        <div className="flex items-start gap-4">
          <div className={`h-12 w-12 rounded-lg flex items-center justify-center ${colorClasses[tool.color]}`}>
            <Icon className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-lg text-slate-900 mb-1">{tool.name}</h3>
            <p className="text-sm text-slate-600 mb-4">{tool.description}</p>
            <Button size="sm">
              Try Now
              <Sparkles className="h-4 w-4 ml-2" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

const MAX_RESUME_BYTES = 10 * 1024 * 1024
const ALLOWED_RESUME_EXT = /\.(pdf|doc|docx|txt)$/i
const PRIORITY_BADGE = {
  HIGH:   "bg-red-100 text-red-700 border-red-200",
  MEDIUM: "bg-amber-100 text-amber-700 border-amber-200",
  LOW:    "bg-emerald-100 text-emerald-700 border-emerald-200",
}

function ResumeAnalyzer() {
  const dispatch = useDispatch()
  const fileInputRef = useRef(null)
  const { resumes } = useSelector((s) => s.resume)
  const { resumeAnalysis: analysis, isAnalyzingResume, error: aiError } = useSelector((s) => s.ai)

  const [file, setFile]                     = useState(null)
  const [selectedResumeId, setSelectedResumeId] = useState("")
  const [targetJobTitle, setTargetJobTitle] = useState("")
  const [isDragging, setIsDragging]         = useState(false)
  const [isPreparing, setIsPreparing]       = useState(false)

  useEffect(() => {
    dispatch(fetchMyResumes())
    return () => { dispatch(clearResumeAnalysis()) }
  }, [dispatch])

  const handleFileSelect = (chosen) => {
    if (!chosen) return
    if (!ALLOWED_RESUME_EXT.test(chosen.name)) {
      toast.error("Only PDF, DOC, DOCX, and TXT files are supported")
      return
    }
    if (chosen.size > MAX_RESUME_BYTES) {
      toast.error("Resume file must not exceed 10 MB")
      return
    }
    setFile(chosen)
    setSelectedResumeId("")
  }

  const handleAnalyze = async () => {
    if (!file && !selectedResumeId) {
      toast.error("Please upload a resume file or select one of your saved resumes")
      return
    }
    dispatch(clearResumeAnalysis())
    try {
      if (file) {
        await dispatch(analyzeResumeFile({ file, targetJobTitle })).unwrap()
      } else {
        setIsPreparing(true)
        const action = await dispatch(fetchResumeById(Number(selectedResumeId)))
        const fullResume = action.payload?.data ?? action.payload
        if (!fullResume) throw new Error("Failed to load selected resume")

        if (fullResume.uploadedFileUrl) {
          const uploadedFile = await fetchUploadedResumeAsFile(fullResume)
          setIsPreparing(false)
          await dispatch(analyzeResumeFile({ file: uploadedFile, targetJobTitle })).unwrap()
        } else {
          const resumeContent = serializeResume(fullResume)
          setIsPreparing(false)
          if (!resumeContent.trim()) {
            throw new Error("Selected resume has no content yet. Add details before analyzing.")
          }
          await dispatch(analyzeResumeText({
            resumeContent,
            targetJobTitle: targetJobTitle.trim() || null,
          })).unwrap()
        }
      }
      toast.success("Resume analysis complete!")
    } catch (err) {
      setIsPreparing(false)
      toast.error(typeof err === "string" ? err : err?.message || "Failed to analyze resume")
    }
  }

  const isBusy = isPreparing || isAnalyzingResume
  const score = analysis?.overallScore ?? 0

  return (
    <div className="space-y-6">
      <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-lg bg-brand flex items-center justify-center shrink-0">
              <FileText className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 mb-1">AI Resume Analyzer</h2>
              <p className="text-slate-700 text-sm">
                Upload a PDF, DOC, DOCX, or TXT resume—or pick a saved resume—for real AI ATS scoring,
                strengths, keyword detection, and actionable improvements.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-5">
          {/* Dropzone */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="hidden"
            onChange={(e) => {
              handleFileSelect(e.target.files?.[0])
              e.target.value = ""
            }}
          />

          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setIsDragging(false)
              handleFileSelect(e.dataTransfer.files?.[0])
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
              isDragging
                ? "border-brand bg-blue-50"
                : "border-slate-300 hover:border-brand/60 hover:bg-slate-50"
            }`}
          >
            {file ? (
              <div className="flex items-center justify-between gap-3 max-w-md mx-auto rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-left">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="h-6 w-6 text-brand shrink-0" />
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
              <>
                <Upload className="h-10 w-10 text-slate-400 mx-auto mb-3" />
                <h3 className="font-semibold text-slate-900 mb-1">Upload Your Resume</h3>
                <p className="text-sm text-slate-500">Click to browse or drag & drop · PDF, DOC, DOCX, TXT (Max 10MB)</p>
              </>
            )}
          </div>

          {/* Or pick saved resume */}
          {resumes.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="analyzer-saved-resume" className="text-xs font-semibold text-slate-600">
                Or Choose a Saved Resume
              </Label>
              <select
                id="analyzer-saved-resume"
                value={selectedResumeId}
                onChange={(e) => {
                  setSelectedResumeId(e.target.value)
                  if (e.target.value) setFile(null)
                }}
                className="w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand/30"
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

          {/* Target role + Analyze CTA */}
          <div className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full space-y-1.5">
              <Label htmlFor="analyzer-target-role" className="text-xs font-semibold text-slate-600">
                Target Job Role (optional)
              </Label>
              <Input
                id="analyzer-target-role"
                value={targetJobTitle}
                onChange={(e) => setTargetJobTitle(e.target.value)}
                placeholder="e.g. Java Backend Developer, React Engineer"
                disabled={isBusy}
              />
            </div>
            <Button
              onClick={handleAnalyze}
              disabled={isBusy || (!file && !selectedResumeId)}
              className="bg-brand hover:bg-brand/90 w-full sm:w-auto shrink-0"
            >
              {isBusy
                ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Analyzing...</>
                : <><Sparkles className="h-4 w-4 mr-2" />Analyze Resume</>}
            </Button>
          </div>
        </CardContent>
      </Card>

      {isBusy && (
        <AiGenerationLoader
          variant="resume"
          theme="blue"
          title={isPreparing ? "Preparing your resume for AI review" : "AI is analyzing your resume"}
          stepIntervalMs={950}
          steps={[
            "Extracting resume text & structure…",
            "Scanning technical skills & keywords…",
            "Benchmarking ATS score & impact bullets…",
            "Compiling personalized improvements…",
          ]}
        />
      )}

      {aiError && !isBusy && !analysis && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-4 flex items-center gap-3 text-sm text-red-700">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{aiError}</span>
          </CardContent>
        </Card>
      )}

      {!isBusy && analysis && (
        <Card className="animate-in fade-in slide-in-from-bottom-2 duration-300">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Analysis Results</CardTitle>
              {analysis.fileName && (
                <Badge variant="outline" className="text-xs font-normal">
                  {analysis.fileName}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="p-6 bg-blue-50 rounded-xl space-y-3 text-center">
              <div className="text-4xl font-bold text-brand">{score}/100</div>
              <p className="text-sm font-medium text-slate-700">Overall ATS & Readiness Score</p>
              <Progress value={score} className="h-2 max-w-sm mx-auto" />
              {analysis.summary && (
                <p className="text-sm text-slate-600 max-w-2xl mx-auto pt-1">{analysis.summary}</p>
              )}
            </div>

            {analysis.strengths?.length > 0 && (
              <div>
                <h4 className="font-semibold text-green-900 mb-3 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  Strengths
                </h4>
                <ul className="space-y-2">
                  {analysis.strengths.map((item, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm text-slate-700">
                      <span className="text-green-600 font-bold">✓</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <Separator />

            {analysis.improvements?.length > 0 && (
              <div>
                <h4 className="font-semibold text-orange-900 mb-3">Suggested Improvements</h4>
                <div className="space-y-3">
                  {analysis.improvements.map((item, index) => {
                    const prio = (item.priority || "MEDIUM").toUpperCase()
                    return (
                      <div key={index} className="rounded-lg border border-slate-200 p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {item.section || "General"}
                          </span>
                          <Badge variant="outline" className={`text-[11px] ${PRIORITY_BADGE[prio] || PRIORITY_BADGE.MEDIUM}`}>
                            {prio}
                          </Badge>
                        </div>
                        {item.issue && <p className="text-sm font-medium text-slate-800">{item.issue}</p>}
                        {item.suggestion && (
                          <p className="text-sm text-slate-600">
                            <span className="text-orange-600 font-semibold mr-1">→</span>
                            {item.suggestion}
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {analysis.keywords?.length > 0 && (
              <>
                <Separator />
                <div>
                  <h4 className="font-semibold text-slate-900 mb-3">Key Skills Detected</h4>
                  <div className="flex flex-wrap gap-2">
                    {analysis.keywords.map((keyword) => (
                      <Badge key={keyword} variant="secondary">
                        {keyword}
                      </Badge>
                    ))}
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function CoverLetterBuilder() {
  const [jobTitle, setJobTitle] = useState("")
  const [company, setCompany] = useState("")
  const [generatedLetter, setGeneratedLetter] = useState("")
  const [isGenerating, setIsGenerating] = useState(false)

  const handleGenerate = () => {
    if (!jobTitle || !company) {
      toast.error("Please fill in all fields")
      return
    }

    setIsGenerating(true)
    setTimeout(() => {
      setGeneratedLetter(`Dear Hiring Manager,

I am writing to express my strong interest in the ${jobTitle} position at ${company}. With my extensive experience and passion for technology, I am confident I would be a valuable addition to your team.

Throughout my career, I have demonstrated expertise in modern web development and a commitment to delivering high-quality solutions. I am particularly excited about this opportunity at ${company} because of your innovative approach and commitment to excellence.

I would welcome the opportunity to discuss how my skills and experience align with your needs.

Thank you for considering my application.

Best regards,
[Your Name]`)
      setIsGenerating(false)
      toast.success("Cover letter generated!")
    }, 2000)
  }

  return (
    <div className="space-y-6">
      <Card className="border-purple-200 bg-gradient-to-br from-purple-50 to-pink-50">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-lg bg-purple-600 flex items-center justify-center">
              <PenTool className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 mb-2">Cover Letter Builder</h2>
              <p className="text-slate-700 mb-4">
                Generate a professional cover letter tailored to the specific job you're applying for
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Job Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Job Title</label>
            <input
              type="text"
              className="w-full px-3 py-2 border rounded-lg"
              placeholder="e.g. Senior React Developer"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Company Name</label>
            <input
              type="text"
              className="w-full px-3 py-2 border rounded-lg"
              placeholder="e.g. TechCorp Inc."
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
          </div>
          <Button onClick={handleGenerate} disabled={isGenerating} className="w-full">
            <Sparkles className="h-4 w-4 mr-2" />
            {isGenerating ? "Generating..." : "Generate Cover Letter"}
          </Button>
        </CardContent>
      </Card>

      {isGenerating && (
        <AiGenerationLoader
          variant="editor"
          theme="indigo"
          title="Crafting your tailored cover letter"
          stepIntervalMs={600}
          steps={[
            "Reviewing role & company context…",
            "Aligning key achievements…",
            "Polishing tone & structure…",
            "Finalizing draft…",
          ]}
        />
      )}

      {!isGenerating && generatedLetter && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Your Cover Letter</CardTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  navigator.clipboard.writeText(generatedLetter)
                  toast.success("Copied to clipboard!")
                }}
              >
                <Copy className="h-4 w-4 mr-2" />
                Copy
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Textarea
              value={generatedLetter}
              onChange={(e) => setGeneratedLetter(e.target.value)}
              className="min-h-[400px] font-mono text-sm"
            />
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function CareerFeedbackTool() {
  const dispatch = useDispatch()
  const { resumes, isLoading } = useSelector((s) => s.resume)
  const [feedbackResume, setFeedbackResume] = useState(null)
  const [showFeedback, setShowFeedback] = useState(false)

  useEffect(() => {
    dispatch(fetchMyResumes())
  }, [dispatch])

  const handleSelect = (resumeSummary) => {
    dispatch(fetchResumeById(resumeSummary.id)).then((action) => {
      if (action.meta.requestStatus === "fulfilled") {
        setFeedbackResume(action.payload.data ?? action.payload)
        setShowFeedback(true)
      }
    })
  }

  return (
    <>
      {/* Header card */}
      <Card className="border-violet-200 bg-gradient-to-br from-violet-50 to-purple-50 mb-6">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-lg bg-violet-600 flex items-center justify-center shrink-0">
              <BrainCircuit className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 mb-1">AI Career Feedback Engine</h2>
              <p className="text-slate-600 text-sm">
                Select one of your resumes below. The AI will tell you why you may not be getting
                shortlisted, what to improve, and which jobs match your current profile.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Resume list */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Choose a Resume to Analyze</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading && (
            <>
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3 p-4 rounded-lg border border-slate-200">
                  <Skeleton className="h-10 w-10 rounded-lg" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-3 w-1/4" />
                  </div>
                  <Skeleton className="h-8 w-24" />
                </div>
              ))}
            </>
          )}

          {!isLoading && resumes.length === 0 && (
            <div className="text-center py-10 text-slate-500">
              <FileText className="h-10 w-10 mx-auto mb-3 text-slate-300" />
              <p className="text-sm font-medium">No resumes found</p>
              <p className="text-xs mt-1">Create a resume first from the Resumes page.</p>
            </div>
          )}

          {!isLoading && resumes.map((resume) => (
            <div
              key={resume.id}
              className="flex items-center gap-4 p-4 rounded-lg border border-slate-200 hover:border-violet-300 hover:bg-violet-50/50 transition-colors"
            >
              <div className="h-10 w-10 rounded-lg bg-violet-100 flex items-center justify-center shrink-0">
                <FileText className="h-5 w-5 text-violet-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{resume.title}</p>
                <p className="text-xs text-slate-500">{resume.completionScore ?? 0}% complete · {resume.template}</p>
              </div>
              <Button
                size="sm"
                className="bg-violet-600 hover:bg-violet-700 shrink-0"
                onClick={() => handleSelect(resume)}
              >
                <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                Analyze
                <ChevronRight className="h-3.5 w-3.5 ml-1" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <CareerFeedbackDialog
        open={showFeedback}
        onClose={() => setShowFeedback(false)}
        resume={feedbackResume}
      />
    </>
  )
}
