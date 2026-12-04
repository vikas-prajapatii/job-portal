import { useState, useEffect } from "react"
import { useDispatch, useSelector } from "react-redux"
import { useNavigate } from "react-router-dom"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { FileText, Plus, Star, Upload, Sparkles } from "lucide-react"
import { toast } from "sonner"
import {
  fetchMyResumes, fetchResumeById, createResume, uploadResume,
  setDefaultResume, deleteResume, updatePersonalInfo, updateResumeSummary,
  addWorkExperience, addEducation, addSkill, addProject,
} from "@/store/resume/resumeThunk"
import ResumeCard from "@/components/user/resumes/ResumeCard"
import CreateResumeDialog from "@/components/user/resumes/CreateResumeDialog"
import UploadResumeDialog from "@/components/user/resumes/UploadResumeDialog"
import AiResumeBuilderDialog from "@/components/user/resumes/AiResumeBuilderDialog"
import CareerFeedbackDialog from "@/components/user/resumes/CareerFeedbackDialog"
import { TEMPLATES } from "@/components/user/resumes/ResumeTemplates"
import { RESUME_STARTERS } from "@/utils/resumeHelpers"

export default function Resumes() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { resumes, isLoading, isActionLoading, error, actionError } = useSelector((s) => s.resume)
  const { user } = useSelector((s) => s.auth)

  const [showCreate, setShowCreate]           = useState(false)
  const [showAiBuilder, setShowAiBuilder]     = useState(false)
  const [showUpload, setShowUpload]           = useState(false)
  const [creatingStarter, setCreatingStarter] = useState(false)
  const [deleteTarget, setDeleteTarget]       = useState(null)
  const [feedbackResume, setFeedbackResume]   = useState(null)
  const [showFeedback, setShowFeedback]       = useState(false)

  useEffect(() => { dispatch(fetchMyResumes()) }, [dispatch])
  useEffect(() => { if (error) toast.error(error) }, [error])
  useEffect(() => { if (actionError) toast.error(actionError) }, [actionError])

  const seedStarterData = async (resumeId, starterId) => {
    const starter = RESUME_STARTERS.find((s) => s.id === starterId)
    if (!starter || starter.id === "BLANK") return

    const parts = (user?.fullName || "").trim().split(/\s+/)
    const firstName = parts[0] || ""
    const lastName = parts.slice(1).join(" ")

    if (firstName || lastName || user?.email || user?.phone || starter.headline) {
      await dispatch(updatePersonalInfo({
        resumeId,
        data: {
          firstName,
          lastName,
          email: user?.email || "",
          phone: user?.phone || "",
          headline: starter.headline || "",
        },
      })).unwrap().catch(() => null)
    }

    if (starter.summary) {
      await dispatch(updateResumeSummary({ resumeId, summary: starter.summary })).unwrap().catch(() => null)
    }
    for (const exp of starter.experiences ?? []) {
      await dispatch(addWorkExperience({ resumeId, data: exp })).unwrap().catch(() => null)
    }
    for (const edu of starter.educations ?? []) {
      await dispatch(addEducation({ resumeId, data: edu })).unwrap().catch(() => null)
    }
    for (const skill of starter.skills ?? []) {
      await dispatch(addSkill({ resumeId, data: skill })).unwrap().catch(() => null)
    }
    for (const proj of starter.projects ?? []) {
      await dispatch(addProject({ resumeId, data: proj })).unwrap().catch(() => null)
    }
  }

  const handleCreate = async ({ starterId, ...payload }) => {
    setCreatingStarter(true)
    try {
      const created = await dispatch(createResume(payload)).unwrap()
      if (starterId && starterId !== "BLANK") {
        await seedStarterData(created.id, starterId)
      }
      toast.success("Resume created! Opening Resume Builder…")
      setShowCreate(false)
      navigate(`/resumes/${created.id}/edit`)
    } catch (err) {
      toast.error(typeof err === "string" ? err : "Failed to create resume")
    } finally {
      setCreatingStarter(false)
    }
  }

  const handleUpload = (payload) => {
    dispatch(uploadResume(payload)).then((action) => {
      if (action.meta.requestStatus === "fulfilled") {
        toast.success("Resume uploaded!")
        setShowUpload(false)
      } else {
        toast.error(action.payload || "Failed to upload resume")
      }
    })
  }

  const handleSetDefault = (resumeId) => {
    dispatch(setDefaultResume(resumeId)).then((action) => {
      if (action.meta.requestStatus === "fulfilled") toast.success("Default resume updated")
    })
  }

  const handleFeedback = (resumeSummary) => {
    dispatch(fetchResumeById(resumeSummary.id)).then((action) => {
      if (action.meta.requestStatus === "fulfilled") {
        setFeedbackResume(action.payload.data ?? action.payload)
        setShowFeedback(true)
      }
    })
  }

  const handleDeleteConfirm = () => {
    if (!deleteTarget) return
    dispatch(deleteResume(deleteTarget.id)).then((action) => {
      if (action.meta.requestStatus === "fulfilled") {
        toast.success(`"${deleteTarget.title}" deleted`)
        setDeleteTarget(null)
      }
    })
  }

  const defaultResume = resumes.find((r) => r.isDefault)

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <FileText className="h-6 w-6 text-indigo-500" />
              My Resumes
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Build ATS-ready resumes with live preview, AI optimization, or upload existing PDF/DOCX files
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              onClick={() => setShowAiBuilder(true)}
              className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white gap-1.5"
            >
              <Sparkles className="h-4 w-4" />
              Build with AI
            </Button>
            <Button variant="outline" onClick={() => setShowUpload(true)}>
              <Upload className="h-4 w-4 mr-1.5" />
              Upload Resume
            </Button>
            <Button variant="outline" onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4 mr-1.5" />
              New Resume
            </Button>
          </div>
        </div>

        {/* Default resume callout */}
        {defaultResume && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 mb-6 flex items-center gap-3">
            <Star className="h-5 w-5 text-amber-400 fill-current shrink-0" />
            <div>
              <p className="text-sm font-semibold text-foreground">Default Resume</p>
              <p className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">"{defaultResume.title}"</span> will be used when you apply without choosing a version.
              </p>
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 mb-6 text-sm text-red-400">
            {error}
          </div>
        )}

        {/* Loading skeleton */}
        {isLoading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="overflow-hidden border-border">
                <Skeleton className="h-36 w-full rounded-none" />
                <CardContent className="p-4 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-2 w-full" />
                  <div className="flex gap-2 pt-1">
                    <Skeleton className="h-7 flex-1" />
                    <Skeleton className="h-7 w-9" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Empty state */}
        {!isLoading && resumes.length === 0 && (
          <div className="text-center py-20">
            <div className="h-16 w-16 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mx-auto mb-4">
              <FileText className="h-8 w-8 text-indigo-400" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">No resumes yet</h3>
            <p className="text-muted-foreground text-sm mb-6 max-w-md mx-auto">
              Launch our split-screen Resume Builder Studio with 5 ATS-friendly templates or upload your existing PDF/DOCX resume.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button
                onClick={() => setShowAiBuilder(true)}
                className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white gap-1.5"
              >
                <Sparkles className="h-4 w-4" />
                Generate Resume with AI
              </Button>
              <Button variant="outline" onClick={() => setShowUpload(true)}>
                <Upload className="h-4 w-4 mr-1.5" />
                Upload Resume
              </Button>
              <Button variant="outline" onClick={() => setShowCreate(true)}>
                <Plus className="h-4 w-4 mr-1.5" />
                Create Blank / Preset
              </Button>
            </div>
          </div>
        )}

        {/* Resume Grid */}
        {!isLoading && resumes.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {resumes.map((resume) => (
              <ResumeCard
                key={resume.id}
                resume={resume}
                onSetDefault={handleSetDefault}
                onDelete={setDeleteTarget}
                onFeedback={handleFeedback}
                isActionLoading={isActionLoading}
              />
            ))}

            {/* Add new card */}
            <button
              onClick={() => setShowCreate(true)}
              className="border-2 border-dashed border-border rounded-xl min-h-[260px] flex flex-col items-center justify-center gap-3 text-muted-foreground hover:border-indigo-500 hover:text-indigo-400 hover:bg-indigo-500/5 transition-all"
            >
              <div className="h-10 w-10 rounded-xl border-2 border-current flex items-center justify-center">
                <Plus className="h-5 w-5" />
              </div>
              <div className="text-center">
                <p className="text-sm font-medium">New Resume</p>
                <p className="text-xs">Pick a template & starter</p>
              </div>
            </button>
          </div>
        )}

        {/* Template showcase section */}
        {!isLoading && (
          <div className="mt-12">
            <h2 className="text-lg font-semibold text-foreground mb-4">About Our Templates</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {TEMPLATES.map((tmpl) => {
                const Prev = tmpl.preview
                return (
                  <div key={tmpl.value} className="rounded-xl border border-border overflow-hidden bg-card">
                    <div className="h-24 bg-white overflow-hidden">
                      <Prev />
                    </div>
                    <div className="p-3">
                      <p className="text-xs font-bold text-foreground">{tmpl.label}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{tmpl.tagline}</p>
                      <p className="text-[11px] text-indigo-400 mt-1">Best for: {tmpl.bestFor}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Career Feedback Dialog */}
      <CareerFeedbackDialog
        open={showFeedback}
        onClose={() => setShowFeedback(false)}
        resume={feedbackResume}
      />

      {/* Dialogs */}
      <AiResumeBuilderDialog
        open={showAiBuilder}
        onClose={() => setShowAiBuilder(false)}
      />

      <CreateResumeDialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onSubmit={handleCreate}
        onSwitchToAi={() => { setShowCreate(false); setShowAiBuilder(true) }}
        isLoading={isActionLoading || creatingStarter}
      />

      <UploadResumeDialog
        open={showUpload}
        onClose={() => setShowUpload(false)}
        onSubmit={handleUpload}
        isLoading={isActionLoading}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Resume?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <span className="font-semibold">"{deleteTarget?.title}"</span>?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isActionLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={isActionLoading}
              className="bg-red-600 hover:bg-red-700"
            >
              {isActionLoading ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
