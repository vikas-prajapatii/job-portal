import { useState } from "react"
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { FileText, Check, Sparkles, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { TEMPLATES } from "./ResumeTemplates"
import { RESUME_STARTERS } from "@/utils/resumeHelpers"

const VISIBILITY_OPTIONS = [
  { value: "PRIVATE",   label: "Private",   desc: "Only visible when you apply" },
  { value: "PUBLIC",    label: "Public",    desc: "Discoverable by employers" },
  { value: "LINK_ONLY", label: "Link Only", desc: "Share via direct link" },
]

export default function CreateResumeDialog({ open, onClose, onSubmit, onSwitchToAi, isLoading }) {
  const [title, setTitle]           = useState("")
  const [template, setTemplate]     = useState("PROFESSIONAL")
  const [visibility, setVisibility] = useState("PRIVATE")
  const [starterId, setStarterId]   = useState("PROFILE")
  const [isDefault, setIsDefault]   = useState(false)

  const handleSubmit = (e) => {
    e?.preventDefault()
    if (!title.trim()) {
      toast.error("Resume title is required")
      return
    }
    onSubmit({ title: title.trim(), template, visibility, isDefault, starterId })
  }

  const handleClose = (nextOpen) => {
    if (nextOpen) return
    setTitle("")
    setTemplate("PROFESSIONAL")
    setVisibility("PRIVATE")
    setStarterId("PROFILE")
    setIsDefault(false)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl md:max-w-4xl lg:max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <FileText className="h-5 w-5 text-indigo-500" />
            Create New Resume
          </DialogTitle>
          <DialogDescription>
            Choose an ATS-ready template, starter preset, and title to launch the Resume Builder Studio.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 py-2">
          {onSwitchToAi && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-4 w-4 text-indigo-400 shrink-0" />
                <p className="text-xs sm:text-sm text-foreground">
                  Want AI to build your full resume from your skills, education, projects & prompt?
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={onSwitchToAi}
                className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                Build with AI →
              </Button>
            </div>
          )}

          {/* Title */}
          <div className="space-y-1.5">
            <Label className="text-foreground">
              Resume Title <span className="text-red-500">*</span>
            </Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Senior Backend Engineer Resume, Product Manager CV…"
              maxLength={150}
              autoFocus
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>You can rename or switch templates anytime inside the builder.</span>
              <span>{title.length}/150</span>
            </div>
          </div>

          {/* Starter Content Preset */}
          <div>
            <Label className="mb-2.5 flex items-center gap-1.5 text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              Starting Content
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {RESUME_STARTERS.map((st) => {
                const active = starterId === st.id
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStarterId(st.id)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      active
                        ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/40"
                        : "border-border bg-card hover:border-indigo-500/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold text-foreground">{st.label}</span>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                        {st.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-snug">{st.desc}</p>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Template Picker */}
          <div>
            <Label className="mb-3 block text-foreground">Choose a Template</Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {TEMPLATES.map((tmpl) => {
                const Prev = tmpl.preview
                const selected = template === tmpl.value
                return (
                  <button
                    key={tmpl.value}
                    type="button"
                    onClick={() => setTemplate(tmpl.value)}
                    className={`group rounded-xl border-2 overflow-hidden text-left transition-all bg-card ${
                      selected
                        ? "border-indigo-500 ring-2 ring-indigo-500/30 shadow-md"
                        : "border-border hover:border-indigo-400/60"
                    }`}
                  >
                    <div className="h-32 overflow-hidden bg-white relative">
                      <div className="absolute inset-0">
                        <Prev />
                      </div>
                      {selected && (
                        <div className="absolute top-2 right-2 h-5 w-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-md">
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </div>
                      )}
                    </div>
                    <div className="p-2.5 border-t border-border bg-card">
                      <p className="text-xs font-semibold text-foreground">{tmpl.label}</p>
                      <p className="text-[10px] text-muted-foreground leading-tight mt-0.5 line-clamp-2">
                        {tmpl.tagline}
                      </p>
                      <p className="text-[10px] text-indigo-400 mt-1 hidden sm:block truncate">
                        ✓ {tmpl.bestFor}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Visibility */}
          <div>
            <Label className="mb-2 block text-foreground">Visibility</Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {VISIBILITY_OPTIONS.map((opt) => {
                const active = visibility === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setVisibility(opt.value)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      active
                        ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/30"
                        : "border-border bg-card hover:border-indigo-500/40"
                    }`}
                  >
                    <p className={`text-sm font-semibold ${active ? "text-indigo-400" : "text-foreground"}`}>
                      {opt.label}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{opt.desc}</p>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Set as default */}
          <label className="flex items-center gap-3 cursor-pointer p-3 rounded-xl border border-border bg-muted/30">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 rounded border-border text-indigo-600 focus:ring-indigo-500"
            />
            <div>
              <p className="text-sm font-medium text-foreground">Set as default resume</p>
              <p className="text-xs text-muted-foreground">
                Auto-selected when applying without choosing a version
              </p>
            </div>
          </label>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => handleClose(false)} disabled={isLoading}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading || !title.trim()}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  Creating & Opening Builder…
                </>
              ) : (
                "Create & Open Builder →"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
