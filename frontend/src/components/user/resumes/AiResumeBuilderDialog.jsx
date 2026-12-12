import { useEffect, useState } from "react"
import { useDispatch, useSelector } from "react-redux"
import { useNavigate } from "react-router-dom"
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Sparkles, Loader2, Plus, X, Wand2, User, Briefcase,
  GraduationCap, FolderGit2, Code2, Check,
} from "lucide-react"
import { toast } from "sonner"
import { generateFullResume } from "@/store/ai/aiThunk"
import {
  createResume, updatePersonalInfo, updateResumeSummary,
  addWorkExperience, addEducation, addSkill, addProject,
  addCertification, addLanguage,
} from "@/store/resume/resumeThunk"
import { TEMPLATES } from "./ResumeTemplates"
import AiGenerationLoader from "@/components/ui/AiGenerationLoader"

const RESUME_TYPES = [
  { value: "ATS_CORPORATE",       label: "ATS Corporate",    desc: "Clean keyword-rich format for top MNCs" },
  { value: "TECH_STARTUP",        label: "Tech / Product",   desc: "Impact & engineering metrics forward" },
  { value: "FRESHER_GRADUATE",    label: "Fresher / Intern", desc: "Highlights projects, skills & education" },
  { value: "EXECUTIVE_LEADERSHIP",label: "Senior / Lead",    desc: "Architecture, scale & mentorship focus" },
  { value: "CREATIVE_PORTFOLIO",  label: "Creative / UI",    desc: "Bold visual storytelling & portfolio" },
]

const EXPERIENCE_LEVELS = [
  "Fresher (0-1 years)",
  "Junior (1-3 years)",
  "Mid-Level (3-5 years)",
  "Senior (5-8 years)",
  "Lead / Architect (8+ years)",
]

const SUGGESTED_ROLES = [
  "Java Spring Boot Backend Engineer",
  "Full Stack React & Node.js Developer",
  "Python / AI & Machine Learning Engineer",
  "DevOps & Cloud Platform Engineer",
  "Data Analyst / Data Scientist",
]

const QUICK_SKILLS = [
  "Java", "Spring Boot", "React", "TypeScript", "Python",
  "Node.js", "PostgreSQL", "MongoDB", "Docker", "Kubernetes", "AWS", "Git",
]

export default function AiResumeBuilderDialog({ open, onClose }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { user } = useSelector((s) => s.auth)
  const { isGeneratingFullResume } = useSelector((s) => s.ai)

  const [targetRole, setTargetRole] = useState("")
  const [resumeType, setResumeType] = useState("ATS_CORPORATE")
  const [experienceLevel, setExperienceLevel] = useState(EXPERIENCE_LEVELS[1])
  const [templatePreference, setTemplatePreference] = useState("PROFESSIONAL")
  const [customInstructions, setCustomInstructions] = useState("")

  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [city, setCity] = useState("")
  const [country, setCountry] = useState("India")
  const [linkedinUrl, setLinkedinUrl] = useState("")
  const [githubUrl, setGithubUrl] = useState("")
  const [portfolioUrl, setPortfolioUrl] = useState("")

  const [skills, setSkills] = useState(["Java", "Spring Boot", "PostgreSQL"])
  const [skillInput, setSkillInput] = useState("")
  const [educationDetails, setEducationDetails] = useState("")
  const [experienceDetails, setExperienceDetails] = useState("")
  const [projectDetails, setProjectDetails] = useState("")
  const [certificationDetails, setCertificationDetails] = useState("")
  const [languageDetails, setLanguageDetails] = useState("English (Fluent), Hindi (Native)")

  const [savingStep, setSavingStep] = useState("")

  useEffect(() => {
    if (open && user) {
      setFullName((prev) => prev || user.fullName || "")
      setEmail((prev) => prev || user.email || "")
      setPhone((prev) => prev || user.phone || "")
    }
  }, [open, user])

  const addSkillChip = (raw) => {
    const clean = raw.trim()
    if (!clean) return
    if (!skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkills((prev) => [...prev, clean])
    }
    setSkillInput("")
  }

  const removeSkillChip = (name) => {
    setSkills((prev) => prev.filter((s) => s !== name))
  }

  const handleGenerate = async (e) => {
    e?.preventDefault()
    if (!targetRole.trim()) {
      toast.error("Please enter the target role or type of resume you want")
      return
    }
    if (!fullName.trim()) {
      toast.error("Please enter your full name")
      return
    }

    setSavingStep("Asking AI to craft your tailored resume…")
    try {
      const generated = await dispatch(generateFullResume({
        targetRole: targetRole.trim(),
        resumeType,
        experienceLevel,
        templatePreference,
        customInstructions: customInstructions.trim(),
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        city: city.trim(),
        country: country.trim(),
        linkedinUrl: linkedinUrl.trim(),
        githubUrl: githubUrl.trim(),
        portfolioUrl: portfolioUrl.trim(),
        skills,
        educationDetails: educationDetails.trim(),
        experienceDetails: experienceDetails.trim(),
        projectDetails: projectDetails.trim(),
        certificationDetails: certificationDetails.trim(),
        languageDetails: languageDetails.trim(),
      })).unwrap()

      setSavingStep("Creating resume & saving generated sections…")

      const created = await dispatch(createResume({
        title: (generated.suggestedTitle || `${targetRole.trim()} Resume`).slice(0, 150),
        template: generated.recommendedTemplate || templatePreference,
        visibility: "PRIVATE",
        isDefault: false,
      })).unwrap()

      const resumeId = created.id

      if (generated.personalInfo) {
        const pi = generated.personalInfo
        await dispatch(updatePersonalInfo({
          resumeId,
          data: {
            firstName: pi.firstName || fullName.trim().split(/\s+/)[0] || "",
            lastName: pi.lastName || fullName.trim().split(/\s+/).slice(1).join(" "),
            headline: pi.headline || targetRole.trim(),
            email: pi.email || email.trim(),
            phone: pi.phone || phone.trim(),
            city: pi.city || city.trim(),
            country: pi.country || country.trim(),
            linkedinUrl: pi.linkedinUrl || "",
            githubUrl: pi.githubUrl || "",
            portfolioUrl: pi.portfolioUrl || "",
          },
        })).unwrap().catch(() => null)
      }

      if (generated.summary) {
        await dispatch(updateResumeSummary({ resumeId, summary: generated.summary })).unwrap().catch(() => null)
      }

      for (const exp of generated.workExperiences ?? []) {
        await dispatch(addWorkExperience({ resumeId, data: exp })).unwrap().catch(() => null)
      }
      for (const edu of generated.educations ?? []) {
        await dispatch(addEducation({ resumeId, data: edu })).unwrap().catch(() => null)
      }
      for (const sk of generated.skills ?? []) {
        await dispatch(addSkill({ resumeId, data: sk })).unwrap().catch(() => null)
      }
      for (const proj of generated.projects ?? []) {
        await dispatch(addProject({ resumeId, data: proj })).unwrap().catch(() => null)
      }
      for (const cert of generated.certifications ?? []) {
        await dispatch(addCertification({ resumeId, data: cert })).unwrap().catch(() => null)
      }
      for (const lang of generated.languages ?? []) {
        await dispatch(addLanguage({ resumeId, data: lang })).unwrap().catch(() => null)
      }

      toast.success("AI built your complete resume! Fine-tune or download PDF below.")
      onClose()
      navigate(`/resumes/${resumeId}/edit`)
    } catch (err) {
      toast.error(typeof err === "string" ? err : "Failed to build resume with AI")
    } finally {
      setSavingStep("")
    }
  }

  const busy = isGeneratingFullResume || Boolean(savingStep)

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) onClose() }}>
      <DialogContent className="max-w-3xl lg:max-w-5xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white">
              <Wand2 className="h-4 w-4" />
            </div>
            Build Complete Resume with AI
          </DialogTitle>
          <DialogDescription>
            Tell the AI what kind of resume you want along with your details — it will write your summary, polished experience bullets, projects, skills, and open it directly in the live studio.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleGenerate} className="space-y-6 py-2">
          {/* 1. Target Role & Prompt */}
          <div className="p-4 rounded-xl border border-indigo-500/30 bg-indigo-500/5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Sparkles className="h-4 w-4 text-indigo-400" />
              1. What kind of resume do you want?
            </div>

            <div className="space-y-2">
              <Label className="text-foreground">
                Target Role / Job Title <span className="text-red-500">*</span>
              </Label>
              <Input
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Java Spring Boot Backend Engineer, React Full Stack Developer…"
                disabled={busy}
              />
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {SUGGESTED_ROLES.map((role) => (
                  <button
                    key={role}
                    type="button"
                    disabled={busy}
                    onClick={() => setTargetRole(role)}
                    className="text-[11px] px-2.5 py-1 rounded-full border border-border bg-card text-muted-foreground hover:border-indigo-500 hover:text-indigo-400 transition-colors"
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-foreground">Experience Level</Label>
                <select
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                  disabled={busy}
                  className="w-full h-10 border border-input bg-background text-foreground rounded-md px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {EXPERIENCE_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>{lvl}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-foreground">Template Design</Label>
                <select
                  value={templatePreference}
                  onChange={(e) => setTemplatePreference(e.target.value)}
                  disabled={busy}
                  className="w-full h-10 border border-input bg-background text-foreground rounded-md px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {TEMPLATES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label} — {t.tagline}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Resume Style Type Cards */}
            <div className="space-y-1.5">
              <Label className="text-foreground">Resume Style & Focus</Label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {RESUME_TYPES.map((rt) => {
                  const active = resumeType === rt.value
                  return (
                    <button
                      key={rt.value}
                      type="button"
                      disabled={busy}
                      onClick={() => setResumeType(rt.value)}
                      className={`p-2.5 rounded-lg border text-left transition-all ${
                        active
                          ? "border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500/40"
                          : "border-border bg-card hover:border-indigo-500/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-foreground">{rt.label}</span>
                        {active && <Check className="h-3 w-3 text-indigo-400 shrink-0" />}
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{rt.desc}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-foreground">Prompt / Custom Instructions for AI (Optional)</Label>
              <Textarea
                value={customInstructions}
                onChange={(e) => setCustomInstructions(e.target.value)}
                rows={2}
                disabled={busy}
                placeholder="e.g. Emphasize distributed microservices, Redis caching, and system design. Keep it crisp for 1 page ATS screening…"
              />
            </div>
          </div>

          {/* 2. Contact Info */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <User className="h-4 w-4 text-indigo-400" />
              2. Name & Contact Details
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Full Name *</Label>
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Alex Morgan" disabled={busy} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Email</Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="alex@example.com" disabled={busy} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Phone</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" disabled={busy} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">City</Label>
                <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Bengaluru" disabled={busy} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Country</Label>
                <Input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="India" disabled={busy} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">LinkedIn URL</Label>
                <Input value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="https://linkedin.com/in/…" disabled={busy} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">GitHub URL</Label>
                <Input value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} placeholder="https://github.com/…" disabled={busy} />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs text-muted-foreground">Portfolio / Website URL</Label>
                <Input value={portfolioUrl} onChange={(e) => setPortfolioUrl(e.target.value)} placeholder="https://yourportfolio.dev" disabled={busy} />
              </div>
            </div>
          </div>

          {/* 3. Skills */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Code2 className="h-4 w-4 text-indigo-400" />
              3. Your Skills
            </div>
            <div className="flex flex-wrap gap-1.5">
              {skills.map((sk) => (
                <span key={sk} className="inline-flex items-center gap-1 bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 rounded-full px-2.5 py-1 text-xs font-medium">
                  {sk}
                  <button type="button" onClick={() => removeSkillChip(sk)} disabled={busy} className="hover:text-red-400">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkillChip(skillInput) } }}
                placeholder="Type a skill and press Enter (e.g. Kafka, Redis, Next.js)…"
                disabled={busy}
              />
              <Button type="button" variant="outline" onClick={() => addSkillChip(skillInput)} disabled={busy}>
                <Plus className="h-4 w-4 mr-1" /> Add
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SKILLS.filter((q) => !skills.some((s) => s.toLowerCase() === q.toLowerCase())).map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={busy}
                  onClick={() => addSkillChip(q)}
                  className="text-[11px] px-2 py-0.5 rounded-full border border-border bg-muted/40 text-muted-foreground hover:border-indigo-500 hover:text-indigo-400"
                >
                  + {q}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Education, Experience, Projects */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-foreground flex items-center gap-1.5">
                <GraduationCap className="h-4 w-4 text-indigo-400" />
                4. Education
              </Label>
              <Textarea
                value={educationDetails}
                onChange={(e) => setEducationDetails(e.target.value)}
                rows={3}
                disabled={busy}
                placeholder="e.g. B.Tech in Computer Science, NIT Delhi (2021-2025), 8.6 CGPA"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-foreground flex items-center gap-1.5">
                <Briefcase className="h-4 w-4 text-indigo-400" />
                5. Work Experience / Internships
              </Label>
              <Textarea
                value={experienceDetails}
                onChange={(e) => setExperienceDetails(e.target.value)}
                rows={3}
                disabled={busy}
                placeholder="e.g. Backend Intern at TechCorp (May 2024 - Oct 2024): built Spring Boot REST APIs & Redis caching. (Leave blank if fresher)"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-foreground flex items-center gap-1.5">
              <FolderGit2 className="h-4 w-4 text-indigo-400" />
              6. Projects (AI will expand into crisp impact bullets)
            </Label>
            <Textarea
              value={projectDetails}
              onChange={(e) => setProjectDetails(e.target.value)}
              rows={3}
              disabled={busy}
              placeholder="e.g. 1) Microservices Job Portal using Spring Cloud, PostgreSQL, React & Gemini AI. 2) Real-time Chat App using WebSockets & Redis."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Certifications (Optional)</Label>
              <Input
                value={certificationDetails}
                onChange={(e) => setCertificationDetails(e.target.value)}
                placeholder="e.g. AWS Certified Developer, Oracle Java SE"
                disabled={busy}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Languages (Optional)</Label>
              <Input
                value={languageDetails}
                onChange={(e) => setLanguageDetails(e.target.value)}
                placeholder="English (Fluent), Hindi (Native)"
                disabled={busy}
              />
            </div>
          </div>

          {savingStep && (
            <AiGenerationLoader
              variant="editor"
              theme="indigo"
              title="Building your complete ATS resume"
              subtitle={savingStep}
              stepIntervalMs={1100}
              steps={[
                "Structuring profile & summary…",
                "Expanding impact bullet points…",
                "Organizing skills & projects…",
                "Saving sections into your resume…",
              ]}
            />
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={busy || !targetRole.trim() || !fullName.trim()}
              className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white gap-2"
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating Resume…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Complete Resume with AI
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
