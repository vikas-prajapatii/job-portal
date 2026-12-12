import { useEffect, useMemo, useRef, useState } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useDispatch, useSelector } from "react-redux"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import ThemeToggle from "@/components/ui/ThemeToggle"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogFooter,
} from "@/components/ui/dialog"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Textarea } from "@/components/ui/textarea"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import {
  ArrowLeft, Eye, User, FileText, Briefcase, GraduationCap,
  Code2, FolderGit2, Award, Languages, BadgeCheck,
  Plus, Pencil, Trash2, X, Check, Globe,
  Sparkles, Loader2, Camera, Settings, Copy,
  Printer, PanelRightOpen, PanelRightClose, ZoomIn, ZoomOut, Wand2,
} from "lucide-react"
import { GitHubLogoIcon, LinkedInLogoIcon } from "@radix-ui/react-icons"
import {
  fetchResumeById, fetchMyResumes, updatePersonalInfo, updateResumeSummary, updateResume,
  addWorkExperience, updateWorkExperience, deleteWorkExperience,
  addEducation,     updateEducation,     deleteEducation,
  addSkill,         updateSkill,         deleteSkill,
  addProject,       updateProject,       deleteProject,
  addCertification, updateCertification, deleteCertification,
  addAward,         updateAward,         deleteAward,
  addLanguage,      updateLanguage,      deleteLanguage,
} from "@/store/resume/resumeThunk"
import {
  generateResumeSummary, generateExperienceBullets,
  parseResumeText, getResumeImprovements,
} from "@/store/ai/aiThunk"
import { uploadToCloudinary } from "@/utils/uploadToCloudinary"
import { TEMPLATES } from "@/components/user/resumes/ResumeTemplates"
import ResumePaper from "@/components/user/resumes/ResumePaper"
import { computeCompletionScore } from "@/utils/resumeHelpers"

// ── Constants ─────────────────────────────────────────────────────────────────

const JOB_TYPES = ["FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP", "FREELANCE", "REMOTE"]
const PROFICIENCY_LEVELS = ["BEGINNER", "ELEMENTARY", "INTERMEDIATE", "ADVANCED", "EXPERT"]
const LANG_PROFICIENCIES = ["BASIC", "CONVERSATIONAL", "PROFESSIONAL", "FLUENT", "NATIVE"]
const PROF_LABELS = { BEGINNER: "Beginner", ELEMENTARY: "Elementary", INTERMEDIATE: "Intermediate", ADVANCED: "Advanced", EXPERT: "Expert" }
const LANG_LABELS = { BASIC: "Basic", CONVERSATIONAL: "Conversational", PROFESSIONAL: "Professional", FLUENT: "Fluent", NATIVE: "Native" }

const QUICK_SKILLS = [
  "Java", "Spring Boot", "React", "TypeScript", "Python", "Node.js",
  "PostgreSQL", "MongoDB", "Redis", "Docker", "Kubernetes", "AWS",
]

const SECTIONS = [
  { key: "personal",       label: "Personal Info",    icon: User },
  { key: "summary",        label: "Summary",          icon: FileText },
  { key: "experience",     label: "Work Experience",  icon: Briefcase },
  { key: "education",      label: "Education",        icon: GraduationCap },
  { key: "skills",         label: "Skills",           icon: Code2 },
  { key: "projects",       label: "Projects",         icon: FolderGit2 },
  { key: "certifications", label: "Certifications",   icon: BadgeCheck },
  { key: "awards",         label: "Awards",           icon: Award },
  { key: "languages",      label: "Languages",        icon: Languages },
  { key: "ai-review",      label: "AI Review",        icon: Sparkles },
  { key: "parse-resume",   label: "Parse & Import",   icon: Wand2 },
  { key: "settings",       label: "Settings",         icon: Settings },
]

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmtDate = (d) => d ? new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", year: "numeric" }) : ""
const toInput = (d) => d ? String(d).substring(0, 10) : ""

const SELECT_CLASS =
  "w-full h-9 border border-input bg-background text-foreground rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"

// ── Shared: tag input ─────────────────────────────────────────────────────────

function TagInput({ tags = [], onChange, placeholder = "Add tag…" }) {
  const [val, setVal] = useState("")
  const add = () => {
    const v = val.trim()
    if (v && !tags.includes(v)) {
      onChange([...tags, v])
      setVal("")
    }
  }
  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {tags.map((t) => (
          <span key={t} className="flex items-center gap-1 bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 rounded-full px-2.5 py-0.5 text-xs font-medium">
            {t}
            <button type="button" onClick={() => onChange(tags.filter((x) => x !== t))} className="hover:text-red-400">
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add() } }}
          placeholder={placeholder}
          className="h-8 text-sm"
        />
        <Button type="button" size="sm" variant="outline" onClick={add} className="h-8 px-3">Add</Button>
      </div>
    </div>
  )
}

// ── Shared: section wrappers ──────────────────────────────────────────────────

function SectionDialog({ open, onClose, title, onSave, isLoading, children }) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <div className="space-y-3 py-1">{children}</div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>Cancel</Button>
          <Button onClick={onSave} disabled={isLoading} className="bg-indigo-600 hover:bg-indigo-700 text-white">
            {isLoading ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function SectionCard({ item, onEdit, onDelete, children }) {
  return (
    <div className="flex items-start justify-between gap-4 p-4 rounded-xl border border-border bg-card hover:border-indigo-500/40 transition-colors">
      <div className="flex-1 min-w-0">{children}</div>
      <div className="flex items-center gap-1 shrink-0">
        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-indigo-400" onClick={() => onEdit(item)}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-red-500" onClick={() => onDelete(item)}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  )
}

function AddButton({ onClick, label }) {
  return (
    <Button variant="outline" size="sm" onClick={onClick} className="border-dashed hover:border-indigo-500 hover:text-indigo-400">
      <Plus className="h-3.5 w-3.5 mr-1.5" />{label}
    </Button>
  )
}

function FRow({ label, children }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  )
}

function DeleteConfirm({ open, onClose, onConfirm, label, isLoading }) {
  return (
    <AlertDialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {label}?</AlertDialogTitle>
          <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} disabled={isLoading} className="bg-red-600 hover:bg-red-700 text-white">
            {isLoading ? "Deleting…" : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function CopyFromMenu({ resumes, onSelect }) {
  if (!resumes?.length) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 text-xs text-muted-foreground border-dashed hover:text-indigo-400 hover:border-indigo-500">
          <Copy className="h-3.5 w-3.5" />
          Copy from resume
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">Select a resume to copy from</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {resumes.map((r) => (
          <DropdownMenuItem key={r.id} onClick={() => onSelect(r)} className="cursor-pointer gap-2">
            <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{r.title}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// ── Section: Personal Info ────────────────────────────────────────────────────

function PersonalInfoSection({ resumeId, resume, user, isLoading, dispatch, otherResumes = [], onDraftChange }) {
  const pi = resume?.personalInfo ?? {}
  const [form, setForm] = useState({
    firstName: "", lastName: "", headline: "", email: "", phone: "",
    city: "", country: "", linkedinUrl: "", githubUrl: "", portfolioUrl: "", websiteUrl: "",
    profileImage: "",
  })
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const fileInputRef = useRef(null)

  useEffect(() => {
    const next = {
      firstName: pi.firstName ?? "", lastName: pi.lastName ?? "",
      headline: pi.headline ?? "", email: pi.email ?? "", phone: pi.phone ?? "",
      city: pi.city ?? "", country: pi.country ?? "",
      linkedinUrl: pi.linkedinUrl ?? "", githubUrl: pi.githubUrl ?? "",
      portfolioUrl: pi.portfolioUrl ?? "", websiteUrl: pi.websiteUrl ?? "",
      profileImage: pi.profileImage ?? "",
    }
    setForm(next)
    onDraftChange?.(next)
  }, [resume?.id, resume?.personalInfo])

  const f = (k) => (e) => {
    const updated = { ...form, [k]: e.target.value }
    setForm(updated)
    onDraftChange?.(updated)
  }

  const handlePrefillAccount = () => {
    if (!user) return
    const parts = (user.fullName || "").trim().split(/\s+/)
    const updated = {
      ...form,
      firstName: form.firstName || parts[0] || "",
      lastName: form.lastName || parts.slice(1).join(" "),
      email: form.email || user.email || "",
      phone: form.phone || user.phone || "",
    }
    setForm(updated)
    onDraftChange?.(updated)
    toast.success("Filled from your account profile — click Save to persist")
  }

  const handleCopyFrom = (src) => {
    const p = src.personalInfo ?? {}
    const next = {
      firstName: p.firstName ?? "", lastName: p.lastName ?? "",
      headline: p.headline ?? "", email: p.email ?? "", phone: p.phone ?? "",
      city: p.city ?? "", country: p.country ?? "",
      linkedinUrl: p.linkedinUrl ?? "", githubUrl: p.githubUrl ?? "",
      portfolioUrl: p.portfolioUrl ?? "", websiteUrl: p.websiteUrl ?? "",
      profileImage: p.profileImage ?? "",
    }
    setForm(next)
    onDraftChange?.(next)
    toast.success(`Copied from "${src.title}" — click Save to apply`)
  }

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setIsUploadingImage(true)
    try {
      const url = await uploadToCloudinary(file)
      const updated = { ...form, profileImage: url }
      setForm(updated)
      onDraftChange?.(updated)
      toast.success("Image uploaded!")
    } catch (err) {
      toast.error(err?.message || "Image upload failed")
    } finally {
      setIsUploadingImage(false)
    }
  }

  const handleSave = () => {
    dispatch(updatePersonalInfo({ resumeId, data: form })).then((a) => {
      if (a.meta.requestStatus === "fulfilled") toast.success("Personal info saved!")
      else toast.error(a.payload || "Failed to save personal info")
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {user && (
          <Button type="button" variant="outline" size="sm" onClick={handlePrefillAccount} className="text-xs gap-1.5">
            <User className="h-3.5 w-3.5" /> Fill from Account
          </Button>
        )}
        <CopyFromMenu resumes={otherResumes} onSelect={handleCopyFrom} />
      </div>

      {/* Profile Image */}
      <div className="flex flex-col items-center gap-2">
        <div className="relative">
          <div className="h-20 w-20 rounded-full border-2 border-border bg-muted overflow-hidden flex items-center justify-center">
            {form.profileImage
              ? <img src={form.profileImage} alt="Profile" className="h-full w-full object-cover" />
              : <User className="h-8 w-8 text-muted-foreground" />}
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploadingImage}
            className="absolute bottom-0 right-0 h-6 w-6 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow hover:bg-indigo-700 disabled:opacity-60"
          >
            {isUploadingImage ? <Loader2 className="h-3 w-3 animate-spin" /> : <Camera className="h-3 w-3" />}
          </button>
        </div>
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
        <p className="text-xs text-muted-foreground">Optional profile photo (updates live preview)</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FRow label="First Name"><Input value={form.firstName} onChange={f("firstName")} placeholder="John" /></FRow>
        <FRow label="Last Name"><Input value={form.lastName} onChange={f("lastName")} placeholder="Doe" /></FRow>
      </div>
      <FRow label="Professional Headline"><Input value={form.headline} onChange={f("headline")} placeholder="Senior Backend Engineer" /></FRow>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FRow label="Email"><Input type="email" value={form.email} onChange={f("email")} placeholder="you@example.com" /></FRow>
        <FRow label="Phone"><Input value={form.phone} onChange={f("phone")} placeholder="+91 98765 43210" /></FRow>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FRow label="City"><Input value={form.city} onChange={f("city")} placeholder="Bengaluru" /></FRow>
        <FRow label="Country"><Input value={form.country} onChange={f("country")} placeholder="India" /></FRow>
      </div>
      <Separator />
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Online Presence</p>
      <FRow label="LinkedIn URL"><div className="relative"><LinkedInLogoIcon className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={form.linkedinUrl} onChange={f("linkedinUrl")} className="pl-9" placeholder="https://linkedin.com/in/…" /></div></FRow>
      <FRow label="GitHub URL"><div className="relative"><GitHubLogoIcon className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={form.githubUrl} onChange={f("githubUrl")} className="pl-9" placeholder="https://github.com/…" /></div></FRow>
      <FRow label="Portfolio URL"><div className="relative"><Globe className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={form.portfolioUrl} onChange={f("portfolioUrl")} className="pl-9" placeholder="https://mysite.com" /></div></FRow>
      <FRow label="Website URL"><div className="relative"><Globe className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={form.websiteUrl} onChange={f("websiteUrl")} className="pl-9" placeholder="https://blog.mysite.com" /></div></FRow>
      <Button onClick={handleSave} disabled={isLoading} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white">
        <Check className="h-4 w-4 mr-1.5" />{isLoading ? "Saving…" : "Save Personal Info"}
      </Button>
    </div>
  )
}

// ── Section: Summary ──────────────────────────────────────────────────────────

function SummarySection({ resumeId, resume, isLoading, dispatch, otherResumes = [], onDraftChange }) {
  const [text, setText] = useState(resume?.summary ?? "")
  const { isGeneratingResumeSummary } = useSelector((s) => s.ai)

  useEffect(() => {
    const val = resume?.summary ?? ""
    setText(val)
    onDraftChange?.(val)
  }, [resume?.id, resume?.summary])

  const updateText = (val) => {
    setText(val)
    onDraftChange?.(val)
  }

  const handleCopyFrom = (src) => {
    updateText(src.summary ?? "")
    toast.success(`Copied from "${src.title}" — click Save to apply`)
  }

  const handleGenerateWithAI = async () => {
    const payload = {
      targetJobTitle: resume?.personalInfo?.headline || resume?.title || "",
      workExperiences: (resume?.workExperiences ?? []).map((e) => ({
        jobTitle: e.jobTitle, company: e.companyName, description: e.description || "",
      })),
      skills: (resume?.skills ?? []).map((s) => s.skillName).filter(Boolean),
      educations: (resume?.educations ?? []).map((e) => ({
        degree: e.degree, fieldOfStudy: e.fieldOfStudy, institutionName: e.institutionName,
      })),
      yearsOfExperience: null,
    }
    try {
      const result = await dispatch(generateResumeSummary(payload)).unwrap()
      updateText(result.content)
      toast.success("Summary generated!")
    } catch (err) {
      toast.error(err || "Failed to generate summary")
    }
  }

  const handleSave = () => {
    dispatch(updateResumeSummary({ resumeId, summary: text })).then((a) => {
      if (a.meta.requestStatus === "fulfilled") toast.success("Summary saved!")
      else toast.error(a.payload || "Failed to save summary")
    })
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Write a crisp 2–4 sentence overview highlighting your experience, top skills, and impact.</p>
      <div className="flex items-center gap-2 flex-wrap">
        <Button
          onClick={handleGenerateWithAI}
          disabled={isGeneratingResumeSummary}
          variant="outline"
          size="sm"
          className="gap-2 border-indigo-500/40 text-indigo-400 hover:bg-indigo-500/10"
        >
          {isGeneratingResumeSummary
            ? <><Loader2 className="h-4 w-4 animate-spin" />Generating…</>
            : <><Sparkles className="h-4 w-4" />Generate with AI</>}
        </Button>
        <CopyFromMenu resumes={otherResumes} onSelect={handleCopyFrom} />
      </div>
      <Textarea
        value={text}
        onChange={(e) => updateText(e.target.value)}
        rows={6}
        placeholder="Experienced software engineer with 5+ years building scalable distributed systems…"
      />
      <p className="text-xs text-muted-foreground">{text.length} characters</p>
      <Button onClick={handleSave} disabled={isLoading} className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white">
        <Check className="h-4 w-4 mr-1.5" />{isLoading ? "Saving…" : "Save Summary"}
      </Button>
    </div>
  )
}

// ── Section: Work Experience ──────────────────────────────────────────────────

const EXP_DEF = { companyName: "", companyLogoUrl: "", jobTitle: "", employmentType: "FULL_TIME", location: "", startDate: "", endDate: "", isCurrentJob: false, description: "", technologies: [] }

function WorkExperienceSection({ resumeId, data = [], isLoading, dispatch, otherResumes = [] }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(EXP_DEF)
  const [editing, setEd] = useState(null)
  const [delItem, setDel] = useState(null)
  const { isGeneratingBullets } = useSelector((s) => s.ai)
  const f = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const openAdd = () => { setEd(null); setForm(EXP_DEF); setOpen(true) }
  const openEdit = (item) => { setEd(item); setForm({ ...item, startDate: toInput(item.startDate), endDate: toInput(item.endDate), technologies: item.technologies ?? [] }); setOpen(true) }

  const handleCopyFrom = async (src) => {
    const items = src.workExperiences ?? []
    if (!items.length) { toast.info(`No work experiences in "${src.title}"`); return }
    let n = 0
    for (const { id: _id, displayOrder: _ord, ...rest } of items) {
      const r = await dispatch(addWorkExperience({ resumeId, data: rest }))
      if (r.meta.requestStatus === "fulfilled") n++
    }
    if (n > 0) toast.success(`Added ${n} experience${n !== 1 ? "s" : ""} from "${src.title}"`)
  }

  const save = () => {
    if (!form.companyName?.trim() || !form.jobTitle?.trim() || !form.startDate) {
      toast.error("Company, job title, and start date are required")
      return
    }
    const payload = { ...form, endDate: form.isCurrentJob ? null : form.endDate || null }
    const thunk = editing ? updateWorkExperience({ resumeId, experienceId: editing.id, data: payload }) : addWorkExperience({ resumeId, data: payload })
    dispatch(thunk).then((a) => {
      if (a.meta.requestStatus === "fulfilled") { toast.success(editing ? "Updated!" : "Added!"); setOpen(false) }
      else toast.error(a.payload || "Failed to save work experience")
    })
  }

  const del = () => {
    dispatch(deleteWorkExperience({ resumeId, experienceId: delItem.id })).then((a) => {
      if (a.meta.requestStatus === "fulfilled") { toast.success("Deleted"); setDel(null) }
    })
  }

  const handleGenerateBullets = async () => {
    try {
      const result = await dispatch(generateExperienceBullets({
        jobTitle: form.jobTitle,
        company: form.companyName,
        rawDescription: form.description,
        achievementsHint: "",
      })).unwrap()
      const bulleted = (result.bullets ?? []).map((b) => `• ${b}`).join("\n")
      setForm((prev) => ({ ...prev, description: bulleted }))
      toast.success("Bullet points generated!")
    } catch (err) {
      toast.error(err || "Failed to generate bullet points")
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <CopyFromMenu resumes={otherResumes} onSelect={handleCopyFrom} />
        <AddButton onClick={openAdd} label="Add Experience" />
      </div>
      {[...data].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)).map((item) => (
        <SectionCard key={item.id} item={item} onEdit={openEdit} onDelete={setDel}>
          <p className="font-semibold text-foreground">{item.jobTitle}</p>
          <p className="text-sm text-muted-foreground">{item.companyName}{item.location && ` · ${item.location}`}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{fmtDate(item.startDate)} – {item.isCurrentJob ? "Present" : fmtDate(item.endDate)}</p>
          {item.description && <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2 whitespace-pre-line">{item.description}</p>}
          {item.technologies?.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {item.technologies.map((t) => <span key={t} className="text-xs bg-muted text-foreground rounded px-1.5 py-0.5">{t}</span>)}
            </div>
          )}
        </SectionCard>
      ))}
      <SectionDialog open={open} onClose={() => setOpen(false)} title={editing ? "Edit Experience" : "Add Experience"} onSave={save} isLoading={isLoading}>
        <div className="grid grid-cols-2 gap-3">
          <FRow label="Company *"><Input value={form.companyName} onChange={f("companyName")} placeholder="QuantumForge Systems" /></FRow>
          <FRow label="Job Title *"><Input value={form.jobTitle} onChange={f("jobTitle")} placeholder="Senior Engineer" /></FRow>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FRow label="Employment Type">
            <select className={SELECT_CLASS} value={form.employmentType} onChange={f("employmentType")}>
              {JOB_TYPES.map((t) => <option key={t} value={t}>{t.replace("_", " ")}</option>)}
            </select>
          </FRow>
          <FRow label="Location"><Input value={form.location} onChange={f("location")} placeholder="Bengaluru / Remote" /></FRow>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FRow label="Start Date *"><Input type="date" value={form.startDate} onChange={f("startDate")} /></FRow>
          <FRow label="End Date"><Input type="date" value={form.endDate} onChange={f("endDate")} disabled={form.isCurrentJob} /></FRow>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={form.isCurrentJob} onChange={(e) => setForm({ ...form, isCurrentJob: e.target.checked, endDate: "" })} className="rounded" />
          <span className="text-sm text-foreground">Currently working here</span>
        </label>
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">Description & Impact Bullets</Label>
            <Button
              type="button" variant="ghost" size="sm"
              onClick={handleGenerateBullets}
              disabled={isGeneratingBullets || !form.jobTitle}
              className="h-7 gap-1.5 text-xs text-indigo-400 hover:bg-indigo-500/10 px-2"
            >
              {isGeneratingBullets ? <><Loader2 className="h-3 w-3 animate-spin" />Generating…</> : <><Sparkles className="h-3 w-3" />AI Generate Bullets</>}
            </Button>
          </div>
          <Textarea value={form.description} onChange={f("description")} rows={4} placeholder="• Reduced API p95 latency by 40%…" />
        </div>
        <FRow label="Technologies"><TagInput tags={form.technologies} onChange={(v) => setForm({ ...form, technologies: v })} placeholder="Java, AWS…" /></FRow>
      </SectionDialog>
      <DeleteConfirm open={!!delItem} onClose={() => setDel(null)} onConfirm={del} label="experience" isLoading={isLoading} />
    </div>
  )
}

// ── Section: Education ────────────────────────────────────────────────────────

const EDU_DEF = { institutionName: "", degree: "", fieldOfStudy: "", grade: "", startDate: "", endDate: "", isCurrentlyStudying: false, description: "" }

function EducationSection({ resumeId, data = [], isLoading, dispatch, otherResumes = [] }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(EDU_DEF)
  const [editing, setEd] = useState(null)
  const [delItem, setDel] = useState(null)
  const f = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const openAdd = () => { setEd(null); setForm(EDU_DEF); setOpen(true) }
  const openEdit = (item) => { setEd(item); setForm({ ...item, startDate: toInput(item.startDate), endDate: toInput(item.endDate) }); setOpen(true) }

  const handleCopyFrom = async (src) => {
    const items = src.educations ?? []
    if (!items.length) { toast.info(`No education in "${src.title}"`); return }
    let n = 0
    for (const { id: _id, displayOrder: _ord, ...rest } of items) {
      const r = await dispatch(addEducation({ resumeId, data: rest }))
      if (r.meta.requestStatus === "fulfilled") n++
    }
    if (n > 0) toast.success(`Added ${n} education${n !== 1 ? "s" : ""} from "${src.title}"`)
  }

  const save = () => {
    if (!form.institutionName?.trim() || !form.degree?.trim() || !form.startDate) {
      toast.error("Institution, degree, and start date are required")
      return
    }
    const payload = { ...form, endDate: form.isCurrentlyStudying ? null : form.endDate || null }
    const thunk = editing ? updateEducation({ resumeId, educationId: editing.id, data: payload }) : addEducation({ resumeId, data: payload })
    dispatch(thunk).then((a) => {
      if (a.meta.requestStatus === "fulfilled") { toast.success(editing ? "Updated!" : "Added!"); setOpen(false) }
      else toast.error(a.payload || "Failed to save education")
    })
  }

  const del = () => {
    dispatch(deleteEducation({ resumeId, educationId: delItem.id })).then((a) => {
      if (a.meta.requestStatus === "fulfilled") { toast.success("Deleted"); setDel(null) }
    })
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <CopyFromMenu resumes={otherResumes} onSelect={handleCopyFrom} />
        <AddButton onClick={openAdd} label="Add Education" />
      </div>
      {[...data].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)).map((item) => (
        <SectionCard key={item.id} item={item} onEdit={openEdit} onDelete={setDel}>
          <p className="font-semibold text-foreground">{item.degree}{item.fieldOfStudy && ` in ${item.fieldOfStudy}`}</p>
          <p className="text-sm text-muted-foreground">{item.institutionName}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{fmtDate(item.startDate)} – {item.isCurrentlyStudying ? "Present" : fmtDate(item.endDate)}{item.grade && ` · Grade: ${item.grade}`}</p>
        </SectionCard>
      ))}
      <SectionDialog open={open} onClose={() => setOpen(false)} title={editing ? "Edit Education" : "Add Education"} onSave={save} isLoading={isLoading}>
        <FRow label="Institution *"><Input value={form.institutionName} onChange={f("institutionName")} placeholder="IIT / University" /></FRow>
        <div className="grid grid-cols-2 gap-3">
          <FRow label="Degree *"><Input value={form.degree} onChange={f("degree")} placeholder="B.Tech" /></FRow>
          <FRow label="Field of Study"><Input value={form.fieldOfStudy} onChange={f("fieldOfStudy")} placeholder="Computer Science" /></FRow>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <FRow label="Start Date *"><Input type="date" value={form.startDate} onChange={f("startDate")} /></FRow>
          <FRow label="End Date"><Input type="date" value={form.endDate} onChange={f("endDate")} disabled={form.isCurrentlyStudying} /></FRow>
          <FRow label="Grade / GPA"><Input value={form.grade} onChange={f("grade")} placeholder="8.8 / 10" /></FRow>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={form.isCurrentlyStudying} onChange={(e) => setForm({ ...form, isCurrentlyStudying: e.target.checked, endDate: "" })} className="rounded" />
          <span className="text-sm text-foreground">Currently studying</span>
        </label>
        <FRow label="Description"><Textarea value={form.description} onChange={f("description")} rows={2} placeholder="Coursework, honours, thesis…" /></FRow>
      </SectionDialog>
      <DeleteConfirm open={!!delItem} onClose={() => setDel(null)} onConfirm={del} label="education" isLoading={isLoading} />
    </div>
  )
}

// ── Section: Skills (with 1-click chips) ──────────────────────────────────────

const SKILL_DEF = { skillName: "", proficiencyLevel: "INTERMEDIATE", yearsOfExperience: "" }

function SkillsSection({ resumeId, data = [], isLoading, dispatch, otherResumes = [] }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(SKILL_DEF)
  const [editing, setEd] = useState(null)
  const [delItem, setDel] = useState(null)
  const f = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const openAdd = () => { setEd(null); setForm(SKILL_DEF); setOpen(true) }
  const openEdit = (item) => { setEd(item); setForm({ ...item }); setOpen(true) }

  const existingNames = new Set((data ?? []).map((s) => s.skillName?.toLowerCase()))

  const handleQuickAddSkill = async (skillName) => {
    if (existingNames.has(skillName.toLowerCase())) return
    const r = await dispatch(addSkill({ resumeId, data: { skillName, proficiencyLevel: "INTERMEDIATE", yearsOfExperience: null } }))
    if (r.meta.requestStatus === "fulfilled") toast.success(`Added ${skillName}`)
    else toast.error(r.payload || `Could not add ${skillName}`)
  }

  const handleCopyFrom = async (src) => {
    const items = src.skills ?? []
    if (!items.length) { toast.info(`No skills in "${src.title}"`); return }
    let n = 0
    for (const { id: _id, displayOrder: _ord, ...rest } of items) {
      const r = await dispatch(addSkill({ resumeId, data: rest }))
      if (r.meta.requestStatus === "fulfilled") n++
    }
    if (n > 0) toast.success(`Added ${n} skill${n !== 1 ? "s" : ""} from "${src.title}"`)
  }

  const save = () => {
    if (!form.skillName?.trim()) { toast.error("Skill name is required"); return }
    const payload = { ...form, yearsOfExperience: form.yearsOfExperience ? Number(form.yearsOfExperience) : null }
    const thunk = editing ? updateSkill({ resumeId, skillId: editing.id, data: payload }) : addSkill({ resumeId, data: payload })
    dispatch(thunk).then((a) => {
      if (a.meta.requestStatus === "fulfilled") { toast.success(editing ? "Updated!" : "Added!"); setOpen(false) }
      else toast.error(a.payload || "Failed to save skill")
    })
  }

  const del = () => {
    dispatch(deleteSkill({ resumeId, skillId: delItem.id })).then((a) => {
      if (a.meta.requestStatus === "fulfilled") { toast.success("Deleted"); setDel(null) }
    })
  }

  const PROF_COLOR = { BEGINNER: "bg-slate-400", ELEMENTARY: "bg-blue-300", INTERMEDIATE: "bg-blue-500", ADVANCED: "bg-indigo-500", EXPERT: "bg-emerald-500" }
  const PROF_PCT = { BEGINNER: 20, ELEMENTARY: 40, INTERMEDIATE: 60, ADVANCED: 80, EXPERT: 100 }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <CopyFromMenu resumes={otherResumes} onSelect={handleCopyFrom} />
        <AddButton onClick={openAdd} label="Add Custom Skill" />
      </div>

      {/* 1-click quick add chips */}
      <div className="p-3 rounded-xl border border-border bg-muted/30 space-y-2">
        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">Quick-add popular skills</p>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_SKILLS.map((sk) => {
            const added = existingNames.has(sk.toLowerCase())
            return (
              <button
                key={sk}
                type="button"
                disabled={added || isLoading}
                onClick={() => handleQuickAddSkill(sk)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                  added
                    ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400 cursor-default"
                    : "bg-card border-border text-foreground hover:border-indigo-500 hover:text-indigo-400"
                }`}
              >
                {added ? `✓ ${sk}` : `+ ${sk}`}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[...data].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)).map((item) => (
          <div key={item.id} className="flex items-center justify-between p-3 rounded-xl border border-border bg-card hover:border-indigo-500/40">
            <div className="flex-1 min-w-0 mr-2">
              <div className="flex justify-between mb-1">
                <span className="text-sm font-medium text-foreground">{item.skillName}</span>
                <span className="text-xs text-muted-foreground">{PROF_LABELS[item.proficiencyLevel]}</span>
              </div>
              <div className="h-1.5 bg-muted rounded-full">
                <div className={`h-1.5 rounded-full ${PROF_COLOR[item.proficiencyLevel] || "bg-indigo-500"}`} style={{ width: `${PROF_PCT[item.proficiencyLevel] ?? 60}%` }} />
              </div>
              {item.yearsOfExperience && <p className="text-xs text-muted-foreground mt-1">{item.yearsOfExperience} yr{item.yearsOfExperience !== 1 ? "s" : ""}</p>}
            </div>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-indigo-400" onClick={() => openEdit(item)}><Pencil className="h-3 w-3" /></Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-red-500" onClick={() => setDel(item)}><Trash2 className="h-3 w-3" /></Button>
            </div>
          </div>
        ))}
      </div>

      <SectionDialog open={open} onClose={() => setOpen(false)} title={editing ? "Edit Skill" : "Add Skill"} onSave={save} isLoading={isLoading}>
        <FRow label="Skill Name *"><Input value={form.skillName} onChange={f("skillName")} placeholder="e.g. React" /></FRow>
        <div className="grid grid-cols-2 gap-3">
          <FRow label="Proficiency Level *">
            <select className={SELECT_CLASS} value={form.proficiencyLevel} onChange={f("proficiencyLevel")}>
              {PROFICIENCY_LEVELS.map((l) => <option key={l} value={l}>{PROF_LABELS[l]}</option>)}
            </select>
          </FRow>
          <FRow label="Years of Experience"><Input type="number" min={0} max={50} value={form.yearsOfExperience} onChange={f("yearsOfExperience")} placeholder="3" /></FRow>
        </div>
      </SectionDialog>
      <DeleteConfirm open={!!delItem} onClose={() => setDel(null)} onConfirm={del} label="skill" isLoading={isLoading} />
    </div>
  )
}

// ── Section: Projects ─────────────────────────────────────────────────────────

const PROJ_DEF = { title: "", description: "", technologies: [], projectUrl: "", sourceCodeUrl: "", startDate: "", endDate: "", isOngoing: false }

function ProjectsSection({ resumeId, data = [], isLoading, dispatch, otherResumes = [] }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(PROJ_DEF)
  const [editing, setEd] = useState(null)
  const [delItem, setDel] = useState(null)
  const f = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const openAdd = () => { setEd(null); setForm(PROJ_DEF); setOpen(true) }
  const openEdit = (item) => { setEd(item); setForm({ ...item, startDate: toInput(item.startDate), endDate: toInput(item.endDate), technologies: item.technologies ?? [] }); setOpen(true) }

  const handleCopyFrom = async (src) => {
    const items = src.projects ?? []
    if (!items.length) { toast.info(`No projects in "${src.title}"`); return }
    let n = 0
    for (const { id: _id, displayOrder: _ord, ...rest } of items) {
      const r = await dispatch(addProject({ resumeId, data: rest }))
      if (r.meta.requestStatus === "fulfilled") n++
    }
    if (n > 0) toast.success(`Added ${n} project${n !== 1 ? "s" : ""} from "${src.title}"`)
  }

  const save = () => {
    if (!form.title?.trim()) { toast.error("Project title is required"); return }
    const payload = { ...form, endDate: form.isOngoing ? null : form.endDate || null, projectUrl: form.projectUrl || null, sourceCodeUrl: form.sourceCodeUrl || null }
    const thunk = editing ? updateProject({ resumeId, projectId: editing.id, data: payload }) : addProject({ resumeId, data: payload })
    dispatch(thunk).then((a) => {
      if (a.meta.requestStatus === "fulfilled") { toast.success(editing ? "Updated!" : "Added!"); setOpen(false) }
      else toast.error(a.payload || "Failed to save project")
    })
  }

  const del = () => {
    dispatch(deleteProject({ resumeId, projectId: delItem.id })).then((a) => {
      if (a.meta.requestStatus === "fulfilled") { toast.success("Deleted"); setDel(null) }
    })
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <CopyFromMenu resumes={otherResumes} onSelect={handleCopyFrom} />
        <AddButton onClick={openAdd} label="Add Project" />
      </div>
      {[...data].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)).map((item) => (
        <SectionCard key={item.id} item={item} onEdit={openEdit} onDelete={setDel}>
          <p className="font-semibold text-foreground">{item.title}</p>
          {item.description && <p className="text-sm text-muted-foreground line-clamp-2 mt-0.5">{item.description}</p>}
          {item.technologies?.length > 0 && <div className="flex flex-wrap gap-1 mt-1.5">{item.technologies.map((t) => <span key={t} className="text-xs bg-muted text-foreground rounded px-1.5 py-0.5">{t}</span>)}</div>}
          <div className="flex gap-3 mt-1.5 text-xs text-indigo-400">
            {item.projectUrl && <a href={item.projectUrl} target="_blank" rel="noreferrer">Demo ↗</a>}
            {item.sourceCodeUrl && <a href={item.sourceCodeUrl} target="_blank" rel="noreferrer">Source ↗</a>}
          </div>
        </SectionCard>
      ))}
      <SectionDialog open={open} onClose={() => setOpen(false)} title={editing ? "Edit Project" : "Add Project"} onSave={save} isLoading={isLoading}>
        <FRow label="Title *"><Input value={form.title} onChange={f("title")} placeholder="AI Resume & Job Portal" /></FRow>
        <FRow label="Description"><Textarea value={form.description} onChange={f("description")} rows={3} /></FRow>
        <FRow label="Technologies"><TagInput tags={form.technologies} onChange={(v) => setForm({ ...form, technologies: v })} /></FRow>
        <div className="grid grid-cols-2 gap-3">
          <FRow label="Start Date"><Input type="date" value={form.startDate} onChange={f("startDate")} /></FRow>
          <FRow label="End Date"><Input type="date" value={form.endDate} onChange={f("endDate")} disabled={form.isOngoing} /></FRow>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={form.isOngoing} onChange={(e) => setForm({ ...form, isOngoing: e.target.checked, endDate: "" })} className="rounded" />
          <span className="text-sm text-foreground">Ongoing project</span>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <FRow label="Live URL"><Input value={form.projectUrl} onChange={f("projectUrl")} placeholder="https://…" /></FRow>
          <FRow label="Source Code URL"><Input value={form.sourceCodeUrl} onChange={f("sourceCodeUrl")} placeholder="https://github.com/…" /></FRow>
        </div>
      </SectionDialog>
      <DeleteConfirm open={!!delItem} onClose={() => setDel(null)} onConfirm={del} label="project" isLoading={isLoading} />
    </div>
  )
}

// ── Section: Certifications ───────────────────────────────────────────────────

const CERT_DEF = { name: "", issuingOrganization: "", issueDate: "", expiryDate: "", credentialId: "", credentialUrl: "" }

function CertificationsSection({ resumeId, data = [], isLoading, dispatch, otherResumes = [] }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(CERT_DEF)
  const [editing, setEd] = useState(null)
  const [delItem, setDel] = useState(null)
  const f = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const openAdd = () => { setEd(null); setForm(CERT_DEF); setOpen(true) }
  const openEdit = (item) => { setEd(item); setForm({ ...item, issueDate: toInput(item.issueDate), expiryDate: toInput(item.expiryDate) }); setOpen(true) }

  const handleCopyFrom = async (src) => {
    const items = src.certifications ?? []
    if (!items.length) { toast.info(`No certifications in "${src.title}"`); return }
    let n = 0
    for (const { id: _id, displayOrder: _ord, ...rest } of items) {
      const r = await dispatch(addCertification({ resumeId, data: rest }))
      if (r.meta.requestStatus === "fulfilled") n++
    }
    if (n > 0) toast.success(`Added ${n} certification${n !== 1 ? "s" : ""} from "${src.title}"`)
  }

  const save = () => {
    if (!form.name?.trim() || !form.issuingOrganization?.trim() || !form.issueDate) {
      toast.error("Name, issuing organization, and issue date are required")
      return
    }
    const payload = { ...form, expiryDate: form.expiryDate || null, credentialId: form.credentialId || null, credentialUrl: form.credentialUrl || null }
    const thunk = editing ? updateCertification({ resumeId, certificationId: editing.id, data: payload }) : addCertification({ resumeId, data: payload })
    dispatch(thunk).then((a) => {
      if (a.meta.requestStatus === "fulfilled") { toast.success(editing ? "Updated!" : "Added!"); setOpen(false) }
      else toast.error(a.payload || "Failed to save certification")
    })
  }

  const del = () => {
    dispatch(deleteCertification({ resumeId, certificationId: delItem.id })).then((a) => {
      if (a.meta.requestStatus === "fulfilled") { toast.success("Deleted"); setDel(null) }
    })
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <CopyFromMenu resumes={otherResumes} onSelect={handleCopyFrom} />
        <AddButton onClick={openAdd} label="Add Certification" />
      </div>
      {[...data].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)).map((item) => (
        <SectionCard key={item.id} item={item} onEdit={openEdit} onDelete={setDel}>
          <p className="font-semibold text-foreground">{item.name}</p>
          <p className="text-sm text-muted-foreground">{item.issuingOrganization}</p>
          <p className="text-xs text-muted-foreground">{fmtDate(item.issueDate)}{item.expiryDate && ` – Exp ${fmtDate(item.expiryDate)}`}</p>
          {item.credentialUrl && <a href={item.credentialUrl} target="_blank" rel="noreferrer" className="text-xs text-indigo-400">Verify ↗</a>}
        </SectionCard>
      ))}
      <SectionDialog open={open} onClose={() => setOpen(false)} title={editing ? "Edit Certification" : "Add Certification"} onSave={save} isLoading={isLoading}>
        <FRow label="Certification Name *"><Input value={form.name} onChange={f("name")} placeholder="AWS Solutions Architect" /></FRow>
        <FRow label="Issuing Organization *"><Input value={form.issuingOrganization} onChange={f("issuingOrganization")} placeholder="Amazon Web Services" /></FRow>
        <div className="grid grid-cols-2 gap-3">
          <FRow label="Issue Date *"><Input type="date" value={form.issueDate} onChange={f("issueDate")} /></FRow>
          <FRow label="Expiry Date"><Input type="date" value={form.expiryDate} onChange={f("expiryDate")} /></FRow>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FRow label="Credential ID"><Input value={form.credentialId} onChange={f("credentialId")} /></FRow>
          <FRow label="Credential URL"><Input value={form.credentialUrl} onChange={f("credentialUrl")} placeholder="https://…" /></FRow>
        </div>
      </SectionDialog>
      <DeleteConfirm open={!!delItem} onClose={() => setDel(null)} onConfirm={del} label="certification" isLoading={isLoading} />
    </div>
  )
}

// ── Section: Awards ───────────────────────────────────────────────────────────

const AWARD_DEF = { title: "", issuedBy: "", awardDate: "", description: "" }

function AwardsSection({ resumeId, data = [], isLoading, dispatch, otherResumes = [] }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(AWARD_DEF)
  const [editing, setEd] = useState(null)
  const [delItem, setDel] = useState(null)
  const f = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const openAdd = () => { setEd(null); setForm(AWARD_DEF); setOpen(true) }
  const openEdit = (item) => { setEd(item); setForm({ ...item, awardDate: toInput(item.awardDate) }); setOpen(true) }

  const handleCopyFrom = async (src) => {
    const items = src.awards ?? []
    if (!items.length) { toast.info(`No awards in "${src.title}"`); return }
    let n = 0
    for (const { id: _id, displayOrder: _ord, ...rest } of items) {
      const r = await dispatch(addAward({ resumeId, data: rest }))
      if (r.meta.requestStatus === "fulfilled") n++
    }
    if (n > 0) toast.success(`Added ${n} award${n !== 1 ? "s" : ""} from "${src.title}"`)
  }

  const save = () => {
    if (!form.title?.trim()) { toast.error("Award title is required"); return }
    const payload = { ...form, awardDate: form.awardDate || null, issuedBy: form.issuedBy || null }
    const thunk = editing ? updateAward({ resumeId, awardId: editing.id, data: payload }) : addAward({ resumeId, data: payload })
    dispatch(thunk).then((a) => {
      if (a.meta.requestStatus === "fulfilled") { toast.success(editing ? "Updated!" : "Added!"); setOpen(false) }
      else toast.error(a.payload || "Failed to save award")
    })
  }

  const del = () => {
    dispatch(deleteAward({ resumeId, awardId: delItem.id })).then((a) => {
      if (a.meta.requestStatus === "fulfilled") { toast.success("Deleted"); setDel(null) }
    })
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <CopyFromMenu resumes={otherResumes} onSelect={handleCopyFrom} />
        <AddButton onClick={openAdd} label="Add Award" />
      </div>
      {[...data].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)).map((item) => (
        <SectionCard key={item.id} item={item} onEdit={openEdit} onDelete={setDel}>
          <p className="font-semibold text-foreground">{item.title}</p>
          {item.issuedBy && <p className="text-sm text-muted-foreground">by {item.issuedBy}</p>}
          {item.awardDate && <p className="text-xs text-muted-foreground">{fmtDate(item.awardDate)}</p>}
          {item.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{item.description}</p>}
        </SectionCard>
      ))}
      <SectionDialog open={open} onClose={() => setOpen(false)} title={editing ? "Edit Award" : "Add Award"} onSave={save} isLoading={isLoading}>
        <FRow label="Award Title *"><Input value={form.title} onChange={f("title")} placeholder="Employee of the Year" /></FRow>
        <div className="grid grid-cols-2 gap-3">
          <FRow label="Issued By"><Input value={form.issuedBy} onChange={f("issuedBy")} placeholder="TechCorp Inc." /></FRow>
          <FRow label="Award Date"><Input type="date" value={form.awardDate} onChange={f("awardDate")} /></FRow>
        </div>
        <FRow label="Description"><Textarea value={form.description} onChange={f("description")} rows={2} /></FRow>
      </SectionDialog>
      <DeleteConfirm open={!!delItem} onClose={() => setDel(null)} onConfirm={del} label="award" isLoading={isLoading} />
    </div>
  )
}

// ── Section: Languages ────────────────────────────────────────────────────────

const LANG_DEF = { languageName: "", proficiency: "PROFESSIONAL" }

function LanguagesSection({ resumeId, data = [], isLoading, dispatch, otherResumes = [] }) {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(LANG_DEF)
  const [editing, setEd] = useState(null)
  const [delItem, setDel] = useState(null)
  const f = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const openAdd = () => { setEd(null); setForm(LANG_DEF); setOpen(true) }
  const openEdit = (item) => { setEd(item); setForm({ ...item }); setOpen(true) }

  const handleCopyFrom = async (src) => {
    const items = src.languages ?? []
    if (!items.length) { toast.info(`No languages in "${src.title}"`); return }
    let n = 0
    for (const { id: _id, displayOrder: _ord, ...rest } of items) {
      const r = await dispatch(addLanguage({ resumeId, data: rest }))
      if (r.meta.requestStatus === "fulfilled") n++
    }
    if (n > 0) toast.success(`Added ${n} language${n !== 1 ? "s" : ""} from "${src.title}"`)
  }

  const save = () => {
    if (!form.languageName?.trim()) { toast.error("Language name is required"); return }
    const thunk = editing ? updateLanguage({ resumeId, languageId: editing.id, data: form }) : addLanguage({ resumeId, data: form })
    dispatch(thunk).then((a) => {
      if (a.meta.requestStatus === "fulfilled") { toast.success(editing ? "Updated!" : "Added!"); setOpen(false) }
      else toast.error(a.payload || "Failed to save language")
    })
  }

  const del = () => {
    dispatch(deleteLanguage({ resumeId, languageId: delItem.id })).then((a) => {
      if (a.meta.requestStatus === "fulfilled") { toast.success("Deleted"); setDel(null) }
    })
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <CopyFromMenu resumes={otherResumes} onSelect={handleCopyFrom} />
        <AddButton onClick={openAdd} label="Add Language" />
      </div>
      <div className="flex flex-wrap gap-3">
        {[...data].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)).map((item) => (
          <div key={item.id} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-foreground">
            <div>
              <p className="text-sm font-semibold">{item.languageName}</p>
              <p className="text-xs text-muted-foreground">{LANG_LABELS[item.proficiency] ?? item.proficiency}</p>
            </div>
            <div className="flex gap-1 ml-1">
              <button onClick={() => openEdit(item)} className="text-muted-foreground hover:text-indigo-400"><Pencil className="h-3 w-3" /></button>
              <button onClick={() => setDel(item)} className="text-muted-foreground hover:text-red-500"><Trash2 className="h-3 w-3" /></button>
            </div>
          </div>
        ))}
      </div>
      <SectionDialog open={open} onClose={() => setOpen(false)} title={editing ? "Edit Language" : "Add Language"} onSave={save} isLoading={isLoading}>
        <FRow label="Language *"><Input value={form.languageName} onChange={f("languageName")} placeholder="English" /></FRow>
        <FRow label="Proficiency *">
          <select className={SELECT_CLASS} value={form.proficiency} onChange={f("proficiency")}>
            {LANG_PROFICIENCIES.map((l) => <option key={l} value={l}>{LANG_LABELS[l]}</option>)}
          </select>
        </FRow>
      </SectionDialog>
      <DeleteConfirm open={!!delItem} onClose={() => setDel(null)} onConfirm={del} label="language" isLoading={isLoading} />
    </div>
  )
}

// ── Section: Settings ────────────────────────────────────────────────────────

const VISIBILITY_OPTIONS = [
  { value: "PRIVATE",   label: "Private",   desc: "Only visible when you apply" },
  { value: "PUBLIC",    label: "Public",    desc: "Discoverable by employers" },
  { value: "LINK_ONLY", label: "Link Only", desc: "Share via direct link" },
]

function ResumeSettingsSection({ resumeId, resume, isLoading, dispatch }) {
  const [title, setTitle] = useState(resume?.title ?? "")
  const [template, setTemplate] = useState(resume?.template ?? "PROFESSIONAL")
  const [visibility, setVisibility] = useState(resume?.visibility ?? "PRIVATE")

  useEffect(() => {
    if (resume) {
      setTitle(resume.title ?? "")
      setTemplate(resume.template ?? "PROFESSIONAL")
      setVisibility(resume.visibility ?? "PRIVATE")
    }
  }, [resume])

  const handleSave = () => {
    dispatch(updateResume({ resumeId, data: { title, template, visibility } })).then((a) => {
      if (a.meta.requestStatus === "fulfilled") toast.success("Settings saved!")
      else toast.error(a.payload || "Failed to update settings")
    })
  }

  return (
    <div className="space-y-6">
      <FRow label="Resume Title">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} placeholder="e.g. Backend Engineer Resume" />
        <p className="text-xs text-muted-foreground mt-1">{title.length}/150</p>
      </FRow>

      <Separator />

      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Template</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {TEMPLATES.map((tmpl) => {
            const Prev = tmpl.preview
            const selected = template === tmpl.value
            return (
              <button
                key={tmpl.value}
                type="button"
                onClick={() => setTemplate(tmpl.value)}
                className={`rounded-xl border-2 overflow-hidden text-left transition-all bg-card ${
                  selected ? "border-indigo-500 ring-2 ring-indigo-500/30" : "border-border hover:border-indigo-400/50"
                }`}
              >
                <div className="h-28 overflow-hidden bg-white relative">
                  <div className="absolute inset-0"><Prev /></div>
                  {selected && (
                    <div className="absolute top-2 right-2 h-5 w-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </div>
                  )}
                </div>
                <div className="p-2 border-t border-border">
                  <p className="text-xs font-semibold text-foreground">{tmpl.label}</p>
                  <p className="text-[10px] text-muted-foreground leading-tight mt-0.5 line-clamp-2">{tmpl.tagline}</p>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      <Separator />

      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Visibility</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {VISIBILITY_OPTIONS.map((opt) => {
            const active = visibility === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setVisibility(opt.value)}
                className={`p-3 rounded-lg border text-left transition-all ${
                  active ? "border-indigo-500 bg-indigo-500/10" : "border-border bg-card hover:border-indigo-500/40"
                }`}
              >
                <p className={`text-sm font-medium ${active ? "text-indigo-400" : "text-foreground"}`}>{opt.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{opt.desc}</p>
              </button>
            )
          })}
        </div>
      </div>

      <Button onClick={handleSave} disabled={isLoading || !title.trim()} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white">
        <Check className="h-4 w-4 mr-1.5" />{isLoading ? "Saving…" : "Save Settings"}
      </Button>
    </div>
  )
}

// ── Section: AI Review ────────────────────────────────────────────────────────

const PRIORITY_COLOR = {
  HIGH:   "text-red-400 bg-red-500/10 border-red-500/30",
  MEDIUM: "text-amber-400 bg-amber-500/10 border-amber-500/30",
  LOW:    "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
}

function AiReviewSection({ resume, dispatch }) {
  const { resumeImprovements, isGettingImprovements } = useSelector((s) => s.ai)
  const [jobTitle, setJobTitle] = useState("")

  const handleAnalyze = async () => {
    const content = JSON.stringify({
      personalInfo: resume?.personalInfo,
      summary: resume?.summary,
      workExperiences: resume?.workExperiences,
      skills: resume?.skills,
      educations: resume?.educations,
      projects: resume?.projects,
      certifications: resume?.certifications,
    })
    try {
      await dispatch(getResumeImprovements({ resumeContent: content, targetJobTitle: jobTitle || "" })).unwrap()
    } catch (err) {
      toast.error(err || "Failed to get improvement suggestions")
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">Get AI-powered suggestions to boost ATS readability and impact.</p>
      <div className="flex gap-2">
        <Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="Target job title (optional)…" className="flex-1" />
        <Button onClick={handleAnalyze} disabled={isGettingImprovements} className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white shrink-0">
          {isGettingImprovements ? <><Loader2 className="h-4 w-4 animate-spin" />Analyzing…</> : <><Sparkles className="h-4 w-4" />Analyze Resume</>}
        </Button>
      </div>

      {resumeImprovements && (
        <div className="space-y-5">
          <div className="flex items-center gap-4 p-4 rounded-xl bg-muted/40 border border-border">
            <div className="h-16 w-16 rounded-full border-4 border-indigo-500 flex items-center justify-center shrink-0">
              <span className="text-xl font-bold text-indigo-400">{resumeImprovements.overallScore}</span>
            </div>
            <div>
              <p className="font-semibold text-foreground">Overall Score</p>
              <p className="text-sm text-muted-foreground">{resumeImprovements.summary}</p>
            </div>
          </div>

          {resumeImprovements.strengths?.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-foreground mb-2">Strengths</p>
              <div className="flex flex-wrap gap-2">
                {resumeImprovements.strengths.map((s, i) => (
                  <span key={i} className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded-full px-2.5 py-1">{s}</span>
                ))}
              </div>
            </div>
          )}

          {resumeImprovements.improvements?.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-foreground mb-2">Improvements ({resumeImprovements.improvements.length})</p>
              <div className="space-y-2">
                {resumeImprovements.improvements.map((imp, i) => (
                  <div key={i} className="p-3 rounded-lg border border-border bg-card space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{imp.section}</span>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${PRIORITY_COLOR[imp.priority] ?? "text-muted-foreground bg-muted border-border"}`}>
                        {imp.priority}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-foreground">{imp.issue}</p>
                    <p className="text-sm text-muted-foreground">{imp.suggestion}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Section: Parse & Auto-Fill Resume ─────────────────────────────────────────

function ParseResumeSection({ resumeId, dispatch }) {
  const { resumeParseResult, isParsingResume } = useSelector((s) => s.ai)
  const [rawText, setRawText] = useState("")
  const [applying, setApplying] = useState(false)

  const handleParse = async () => {
    if (!rawText.trim()) { toast.error("Please paste your resume text"); return }
    try {
      await dispatch(parseResumeText({ resumeText: rawText })).unwrap()
      toast.success("Resume parsed! Click 'Apply to This Resume' to import.")
    } catch (err) {
      toast.error(err || "Failed to parse resume")
    }
  }

  const handleApplyParsed = async () => {
    if (!resumeParseResult) return
    setApplying(true)
    try {
      if (resumeParseResult.personalInfo) {
        await dispatch(updatePersonalInfo({ resumeId, data: resumeParseResult.personalInfo })).unwrap().catch(() => null)
      }
      if (resumeParseResult.summary) {
        await dispatch(updateResumeSummary({ resumeId, summary: resumeParseResult.summary })).unwrap().catch(() => null)
      }
      for (const s of resumeParseResult.skills ?? []) {
        const skillName = typeof s === "string" ? s : s.skillName
        if (skillName) {
          await dispatch(addSkill({ resumeId, data: { skillName, proficiencyLevel: "INTERMEDIATE" } })).unwrap().catch(() => null)
        }
      }
      for (const e of resumeParseResult.workExperiences ?? []) {
        if (e.jobTitle && (e.companyName || e.company)) {
          await dispatch(addWorkExperience({
            resumeId,
            data: {
              jobTitle: e.jobTitle,
              companyName: e.companyName || e.company,
              startDate: e.startDate || "2023-01-01",
              endDate: e.endDate || null,
              isCurrentJob: Boolean(e.isCurrentJob),
              description: e.description || "",
              technologies: e.technologies || [],
            },
          })).unwrap().catch(() => null)
        }
      }
      for (const ed of resumeParseResult.educations ?? []) {
        if (ed.institutionName && ed.degree) {
          await dispatch(addEducation({
            resumeId,
            data: {
              institutionName: ed.institutionName,
              degree: ed.degree,
              fieldOfStudy: ed.fieldOfStudy || "",
              startDate: ed.startDate || "2019-08-01",
              endDate: ed.endDate || "2023-05-01",
            },
          })).unwrap().catch(() => null)
        }
      }
      toast.success("Imported parsed details into this resume!")
    } finally {
      setApplying(false)
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Paste raw text from an existing CV and AI will extract structured sections you can apply in 1 click.</p>
      <Textarea value={rawText} onChange={(e) => setRawText(e.target.value)} rows={8} placeholder="Paste your entire resume text here…" />
      <Button onClick={handleParse} disabled={isParsingResume || !rawText.trim()} className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white">
        {isParsingResume ? <><Loader2 className="h-4 w-4 animate-spin" />Parsing…</> : <><Sparkles className="h-4 w-4" />Parse Resume</>}
      </Button>

      {resumeParseResult && (
        <div className="space-y-4 pt-2">
          <Separator />
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="font-semibold text-foreground">Parsed Preview</p>
            <Button onClick={handleApplyParsed} disabled={applying} size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5">
              {applying ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Importing…</> : <><Check className="h-3.5 w-3.5" />Apply to This Resume</>}
            </Button>
          </div>
          {resumeParseResult.personalInfo && (
            <div className="p-3 rounded-lg bg-muted/40 border border-border">
              <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Personal Info</p>
              <p className="font-medium text-foreground">{[resumeParseResult.personalInfo.firstName, resumeParseResult.personalInfo.lastName].filter(Boolean).join(" ")}</p>
              {resumeParseResult.personalInfo.email && <p className="text-sm text-muted-foreground">{resumeParseResult.personalInfo.email}</p>}
            </div>
          )}
          {resumeParseResult.summary && (
            <div className="p-3 rounded-lg bg-muted/40 border border-border">
              <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">Summary</p>
              <p className="text-sm text-foreground">{resumeParseResult.summary}</p>
            </div>
          )}
          {resumeParseResult.skills?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {resumeParseResult.skills.map((s, i) => (
                <span key={i} className="text-xs bg-indigo-500/15 text-indigo-400 rounded-full px-2.5 py-1">
                  {typeof s === "string" ? s : s.skillName}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Main Studio Page ──────────────────────────────────────────────────────────

export default function ResumeEdit() {
  const { id } = useParams()
  const resumeId = Number(id)
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const { currentResume: resume, resumes, isLoading, isActionLoading, error } = useSelector((s) => s.resume)
  const { user } = useSelector((s) => s.auth)
  const otherResumes = resumes.filter((r) => r.id !== resumeId)

  const [activeSection, setActive] = useState("personal")
  const [showLivePreview, setShowLivePreview] = useState(true)
  const [previewZoom, setPreviewZoom] = useState(0.62)
  const [draftPersonalInfo, setDraftPersonalInfo] = useState(null)
  const [draftSummary, setDraftSummary] = useState(null)

  useEffect(() => {
    dispatch(fetchResumeById(resumeId))
    if (resumes.length === 0) dispatch(fetchMyResumes())
  }, [dispatch, resumeId])

  useEffect(() => {
    setDraftPersonalInfo(null)
    setDraftSummary(null)
  }, [resume?.id])

  useEffect(() => { if (error) toast.error(error) }, [error])

  // Merge live unsaved edits into paper preview for real-time feedback
  const liveResume = useMemo(() => {
    if (!resume) return null
    return {
      ...resume,
      personalInfo: draftPersonalInfo ?? resume.personalInfo,
      summary: draftSummary !== null ? draftSummary : resume.summary,
    }
  }, [resume, draftPersonalInfo, draftSummary])

  const liveScore = computeCompletionScore(liveResume)

  const counts = {
    personal:       (liveResume?.personalInfo?.firstName || liveResume?.personalInfo?.email) ? 1 : 0,
    summary:        liveResume?.summary?.trim() ? 1 : 0,
    experience:     liveResume?.workExperiences?.length ?? 0,
    education:      liveResume?.educations?.length ?? 0,
    skills:         liveResume?.skills?.length ?? 0,
    projects:       liveResume?.projects?.length ?? 0,
    certifications: liveResume?.certifications?.length ?? 0,
    awards:         liveResume?.awards?.length ?? 0,
    languages:      liveResume?.languages?.length ?? 0,
  }

  const handleQuickTemplateSwitch = (tmpl) => {
    if (!resume || resume.template === tmpl) return
    dispatch(updateResume({
      resumeId,
      data: { title: resume.title, template: tmpl, visibility: resume.visibility },
    })).then((a) => {
      if (a.meta.requestStatus === "fulfilled") toast.success(`Switched template to ${tmpl}`)
      else toast.error(a.payload || "Could not switch template")
    })
  }

  const activeSec = SECTIONS.find((s) => s.key === activeSection)

  return (
    <div className="flex h-screen flex-col bg-background text-foreground print:h-auto print:bg-white">
      {/* Studio Top Toolbar */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-card border-b border-border shadow-xs print:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="sm" onClick={() => navigate("/resumes")} className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4 mr-1" /> Resumes
          </Button>
          <div className="h-4 w-px bg-border" />
          {isLoading ? (
            <Skeleton className="h-5 w-48" />
          ) : (
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-semibold text-foreground text-sm truncate max-w-[200px] sm:max-w-xs">
                  {resume?.title ?? "Resume Builder"}
                </h1>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400">
                  {liveScore}% Ready
                </span>
              </div>
              <Progress value={liveScore} className="h-1 w-36 mt-1" />
            </div>
          )}
        </div>

        {/* Instant Template Switcher Pills */}
        {resume && (
          <div className="hidden xl:flex items-center gap-1 bg-muted/60 border border-border rounded-lg p-1">
            {TEMPLATES.map((t) => (
              <button
                key={t.value}
                type="button"
                disabled={isActionLoading}
                onClick={() => handleQuickTemplateSwitch(t.value)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  resume.template === t.value
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* Studio Actions */}
        <div className="flex items-center gap-2">
          <ThemeToggle className="h-8 w-8 rounded-full" />
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowLivePreview((p) => !p)}
            className="hidden lg:inline-flex gap-1.5"
          >
            {showLivePreview ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
            {showLivePreview ? "Hide Preview" : "Live Preview"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate(`/resumes/${resumeId}/view`)}>
            <Eye className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Full View</span>
          </Button>
          <Button size="sm" onClick={() => window.print()} className="bg-indigo-600 hover:bg-indigo-700 text-white">
            <Printer className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Print / PDF</span>
          </Button>
        </div>
      </header>

      {/* Studio 3-Pane Workspace */}
      <div className="flex flex-col md:flex-row flex-1 overflow-hidden print:overflow-visible print:block">
        {/* Left Section Nav (horizontal pills on mobile, vertical sidebar on md+) */}
        <aside className="w-full md:w-52 shrink-0 bg-card border-b md:border-b-0 md:border-r border-border overflow-x-auto md:overflow-y-auto flex md:flex-col print:hidden">
          <div className="p-2 md:p-2.5 flex flex-row md:flex-col gap-1 md:gap-0.5 md:space-y-0.5 flex-1">
            {SECTIONS.map(({ key, label, icon: Icon }) => {
              const active = activeSection === key
              return (
                <button
                  key={key}
                  onClick={() => setActive(key)}
                  className={`shrink-0 md:w-full flex items-center justify-between gap-2 px-3 py-1.5 md:py-2 rounded-lg text-xs sm:text-sm transition-all whitespace-nowrap ${
                    active
                      ? "bg-indigo-600 text-white font-medium shadow-xs"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </span>
                  {counts[key] > 0 && (
                    <span className={`text-[11px] rounded-full px-1.5 py-0.5 font-semibold ${
                      active ? "bg-white/20 text-white" : "bg-indigo-500/15 text-indigo-400"
                    }`}>
                      {counts[key]}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </aside>

        {/* Center Editor Pane */}
        <main className="flex-1 min-w-0 overflow-y-auto bg-background p-4 sm:p-6 print:hidden">
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-8 w-48" />
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
            </div>
          ) : (
            <Card className="border-border shadow-xs max-w-2xl mx-auto">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base text-foreground">
                  {activeSec && <activeSec.icon className="h-5 w-5 text-indigo-400" />}
                  {activeSec?.label}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {activeSection === "personal" && (
                  <PersonalInfoSection
                    resumeId={resumeId}
                    resume={resume}
                    user={user}
                    isLoading={isActionLoading}
                    dispatch={dispatch}
                    otherResumes={otherResumes}
                    onDraftChange={setDraftPersonalInfo}
                  />
                )}
                {activeSection === "summary" && (
                  <SummarySection
                    resumeId={resumeId}
                    resume={resume}
                    isLoading={isActionLoading}
                    dispatch={dispatch}
                    otherResumes={otherResumes}
                    onDraftChange={setDraftSummary}
                  />
                )}
                {activeSection === "experience"     && <WorkExperienceSection resumeId={resumeId} data={resume?.workExperiences} isLoading={isActionLoading} dispatch={dispatch} otherResumes={otherResumes} />}
                {activeSection === "education"      && <EducationSection      resumeId={resumeId} data={resume?.educations}      isLoading={isActionLoading} dispatch={dispatch} otherResumes={otherResumes} />}
                {activeSection === "skills"         && <SkillsSection         resumeId={resumeId} data={resume?.skills}          isLoading={isActionLoading} dispatch={dispatch} otherResumes={otherResumes} />}
                {activeSection === "projects"       && <ProjectsSection       resumeId={resumeId} data={resume?.projects}        isLoading={isActionLoading} dispatch={dispatch} otherResumes={otherResumes} />}
                {activeSection === "certifications" && <CertificationsSection resumeId={resumeId} data={resume?.certifications}  isLoading={isActionLoading} dispatch={dispatch} otherResumes={otherResumes} />}
                {activeSection === "awards"         && <AwardsSection         resumeId={resumeId} data={resume?.awards}          isLoading={isActionLoading} dispatch={dispatch} otherResumes={otherResumes} />}
                {activeSection === "languages"      && <LanguagesSection      resumeId={resumeId} data={resume?.languages}       isLoading={isActionLoading} dispatch={dispatch} otherResumes={otherResumes} />}
                {activeSection === "settings"       && <ResumeSettingsSection resumeId={resumeId} resume={resume} isLoading={isActionLoading} dispatch={dispatch} />}
                {activeSection === "ai-review"      && <AiReviewSection       resume={liveResume} dispatch={dispatch} />}
                {activeSection === "parse-resume"   && <ParseResumeSection    resumeId={resumeId} dispatch={dispatch} />}
              </CardContent>
            </Card>
          )}
        </main>

        {/* Right Live A4 Paper Preview Pane (always prints cleanly on print) */}
        <aside
          className={`${
            showLivePreview ? "hidden lg:flex lg:w-[44%] xl:w-[47%]" : "hidden"
          } print:block print:w-full flex-col border-l border-border bg-muted/40 print:border-0 print:bg-white overflow-hidden`}
        >
          <div className="shrink-0 flex items-center justify-between px-4 py-2 border-b border-border bg-card/80 text-xs print:hidden">
            <span className="font-medium text-muted-foreground flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Live Preview · {resume?.template ?? "PROFESSIONAL"}
            </span>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPreviewZoom((z) => Math.max(0.45, +(z - 0.08).toFixed(2)))}>
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <span className="w-10 text-center font-medium text-foreground">{Math.round(previewZoom * 100)}%</span>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPreviewZoom((z) => Math.min(1.0, +(z + 0.08).toFixed(2)))}>
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-6 flex justify-center items-start print:p-0 print:overflow-visible">
            {liveResume && (
              <div
                style={{
                  width: 816,
                  transform: `scale(${previewZoom})`,
                  transformOrigin: "top center",
                  marginBottom: `-${Math.round((1 - previewZoom) * 1056)}px`,
                }}
                className="shadow-2xl rounded-sm overflow-hidden bg-white print:!transform-none print:!w-full print:!mb-0 print:shadow-none print:rounded-none shrink-0"
              >
                <ResumePaper resume={liveResume} />
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
