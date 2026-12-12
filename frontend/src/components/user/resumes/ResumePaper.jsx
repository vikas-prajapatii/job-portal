import { Mail, Phone, MapPin, Globe } from "lucide-react"
import { GitHubLogoIcon, LinkedInLogoIcon } from "@radix-ui/react-icons"

// ── Formatting helpers ─────────────────────────────────────────────────────────

const fmt = (d) => {
  if (!d) return ""
  const normalized = String(d).length === 10 ? `${d}T00:00:00` : d
  const parsed = new Date(normalized)
  return Number.isNaN(parsed.getTime())
    ? String(d)
    : parsed.toLocaleDateString("en-US", { month: "short", year: "numeric" })
}

const fmtRange = (start, end, isCurrent) => {
  const s = fmt(start)
  const e = isCurrent ? "Present" : fmt(end)
  if (!s && !e) return ""
  if (!e) return s
  return `${s} – ${e}`
}

const fullName = (pi) =>
  [pi?.firstName, pi?.lastName].filter(Boolean).join(" ") || pi?.fullName || "Your Name"

const loc = (city, country) => [city, country].filter(Boolean).join(", ")

const workLoc = (w) => w?.location || loc(w?.city, w?.country)
const eduGrade = (e) => e?.grade || e?.gpa
const projName = (p) => p?.title || p?.projectName || "Untitled Project"
const certName = (c) => c?.name || c?.certificationName || "Certification"
const certExp = (c) => c?.expiryDate || c?.expirationDate
const awardTitle = (a) => a?.title || a?.awardTitle || "Award"
const awardOrg = (a) => a?.issuedBy || a?.awardingOrganization
const langProf = (l) => l?.proficiency || l?.proficiencyLevel

const PROF_PCT = {
  BEGINNER: 20,
  ELEMENTARY: 40,
  INTERMEDIATE: 60,
  ADVANCED: 80,
  EXPERT: 100,
}

const LANG_LBL = {
  BASIC: "Basic",
  CONVERSATIONAL: "Conversational",
  PROFESSIONAL: "Professional",
  FLUENT: "Fluent",
  NATIVE: "Native",
}

// ── PROFESSIONAL Template ──────────────────────────────────────────────────────

function ProSectionTitle({ title }) {
  return (
    <div className="flex items-center gap-3 mt-5 mb-2">
      <span className="text-[10px] font-bold tracking-widest uppercase text-[#1e3a5f]">{title}</span>
      <div className="flex-1 h-px bg-[#1e3a5f]" />
    </div>
  )
}

export function ProfessionalTemplate({ resume }) {
  const pi = resume.personalInfo ?? {}
  return (
    <div className="font-sans text-[13px] text-slate-800 px-12 py-10 min-h-[1056px] bg-white">
      <div className="text-center mb-1">
        {pi.profileImage && (
          <div className="flex justify-center mb-3">
            <img src={pi.profileImage} alt={fullName(pi)} className="h-20 w-20 rounded-full object-cover border-2 border-[#1e3a5f]" />
          </div>
        )}
        <h1 className="text-[26px] font-bold tracking-widest uppercase text-[#1e3a5f]">{fullName(pi)}</h1>
        {pi.headline && <p className="text-slate-500 text-sm mt-1">{pi.headline}</p>}
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 mt-2 text-[11px] text-slate-600">
          {pi.email && <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{pi.email}</span>}
          {pi.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{pi.phone}</span>}
          {(pi.city || pi.country) && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{loc(pi.city, pi.country)}</span>}
          {pi.linkedinUrl && <a href={pi.linkedinUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-blue-700 hover:underline"><LinkedInLogoIcon className="h-3 w-3" />LinkedIn</a>}
          {pi.githubUrl && <a href={pi.githubUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-blue-700 hover:underline"><GitHubLogoIcon className="h-3 w-3" />GitHub</a>}
          {(pi.portfolioUrl || pi.websiteUrl) && <a href={pi.portfolioUrl || pi.websiteUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-blue-700 hover:underline"><Globe className="h-3 w-3" />Portfolio</a>}
        </div>
      </div>

      {resume.summary && (<>
        <ProSectionTitle title="Professional Summary" />
        <p className="text-slate-700 leading-relaxed whitespace-pre-line">{resume.summary}</p>
      </>)}

      {resume.workExperiences?.length > 0 && (<>
        <ProSectionTitle title="Work Experience" />
        <div className="space-y-4">
          {resume.workExperiences.map((w, idx) => (
            <div key={w.id ?? idx}>
              <div className="flex justify-between items-baseline gap-2">
                <span className="font-semibold text-slate-900">{w.jobTitle}</span>
                <span className="text-[11px] text-slate-500 shrink-0">{fmtRange(w.startDate, w.endDate, w.isCurrentJob)}</span>
              </div>
              <div className="text-slate-600 text-[11px]">
                {w.companyName}{workLoc(w) ? ` · ${workLoc(w)}` : ""}
              </div>
              {w.description && <p className="text-slate-700 mt-1 leading-relaxed whitespace-pre-line">{w.description}</p>}
              {w.technologies?.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {w.technologies.map((t) => (
                    <span key={t} className="text-[10px] border border-[#1e3a5f] text-[#1e3a5f] rounded px-1.5 py-0.5">{t}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </>)}

      {resume.educations?.length > 0 && (<>
        <ProSectionTitle title="Education" />
        <div className="space-y-3">
          {resume.educations.map((e, idx) => (
            <div key={e.id ?? idx}>
              <div className="flex justify-between items-baseline gap-2">
                <span className="font-semibold text-slate-900">{e.degree}{e.fieldOfStudy ? `, ${e.fieldOfStudy}` : ""}</span>
                <span className="text-[11px] text-slate-500 shrink-0">{fmtRange(e.startDate, e.endDate, e.isCurrentlyStudying)}</span>
              </div>
              <div className="text-slate-600 text-[11px]">
                {e.institutionName}{loc(e.city, e.country) ? ` · ${loc(e.city, e.country)}` : ""}{eduGrade(e) ? ` · Grade: ${eduGrade(e)}` : ""}
              </div>
              {e.description && <p className="text-slate-700 mt-0.5 text-[12px] whitespace-pre-line">{e.description}</p>}
            </div>
          ))}
        </div>
      </>)}

      {resume.skills?.length > 0 && (<>
        <ProSectionTitle title="Skills" />
        <div className="flex flex-wrap gap-1.5">
          {resume.skills.map((s, idx) => (
            <span key={s.id ?? idx} className="text-[11px] border border-[#1e3a5f] text-[#1e3a5f] rounded px-2 py-0.5">
              {s.skillName}{s.proficiencyLevel ? ` · ${s.proficiencyLevel.charAt(0) + s.proficiencyLevel.slice(1).toLowerCase()}` : ""}
            </span>
          ))}
        </div>
      </>)}

      {resume.projects?.length > 0 && (<>
        <ProSectionTitle title="Projects" />
        <div className="space-y-3">
          {resume.projects.map((p, idx) => (
            <div key={p.id ?? idx}>
              <div className="flex justify-between items-baseline gap-2">
                <span className="font-semibold text-slate-900 flex items-center gap-2">
                  {projName(p)}
                  {p.projectUrl && <a href={p.projectUrl} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline text-[11px] font-normal">Live ↗</a>}
                  {p.sourceCodeUrl && <a href={p.sourceCodeUrl} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline text-[11px] font-normal">Code ↗</a>}
                </span>
                <span className="text-[11px] text-slate-500 shrink-0">{fmtRange(p.startDate, p.endDate, p.isOngoing)}</span>
              </div>
              {p.description && <p className="text-slate-700 mt-0.5 leading-relaxed whitespace-pre-line">{p.description}</p>}
              {p.technologies?.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {p.technologies.map((t) => (
                    <span key={t} className="text-[10px] border border-[#1e3a5f] text-[#1e3a5f] rounded px-1.5 py-0.5">{t}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </>)}

      {resume.certifications?.length > 0 && (<>
        <ProSectionTitle title="Certifications" />
        <div className="space-y-2">
          {resume.certifications.map((c, idx) => (
            <div key={c.id ?? idx}>
              <div className="flex justify-between items-baseline gap-2">
                <span className="font-semibold text-slate-900">{certName(c)}</span>
                <span className="text-[11px] text-slate-500 shrink-0">{fmt(c.issueDate)}{certExp(c) ? ` – ${fmt(certExp(c))}` : ""}</span>
              </div>
              <div className="text-slate-600 text-[11px]">
                {c.issuingOrganization}{c.credentialId ? ` · ID: ${c.credentialId}` : ""}
                {c.credentialUrl && <a href={c.credentialUrl} target="_blank" rel="noreferrer" className="ml-1 text-blue-700 hover:underline">Verify ↗</a>}
              </div>
            </div>
          ))}
        </div>
      </>)}

      {resume.awards?.length > 0 && (<>
        <ProSectionTitle title="Awards" />
        <div className="space-y-2">
          {resume.awards.map((a, idx) => (
            <div key={a.id ?? idx}>
              <div className="flex justify-between items-baseline gap-2">
                <span className="font-semibold text-slate-900">{awardTitle(a)}</span>
                <span className="text-[11px] text-slate-500 shrink-0">{fmt(a.awardDate)}</span>
              </div>
              {awardOrg(a) && <div className="text-slate-600 text-[11px]">{awardOrg(a)}</div>}
              {a.description && <p className="text-slate-700 mt-0.5 text-[12px]">{a.description}</p>}
            </div>
          ))}
        </div>
      </>)}

      {resume.languages?.length > 0 && (<>
        <ProSectionTitle title="Languages" />
        <div className="flex flex-wrap gap-3">
          {resume.languages.map((l, idx) => (
            <span key={l.id ?? idx} className="text-[12px]">
              <span className="font-medium">{l.languageName}</span>
              {langProf(l) && <span className="text-slate-500"> ({LANG_LBL[langProf(l)] ?? langProf(l)})</span>}
            </span>
          ))}
        </div>
      </>)}
    </div>
  )
}

// ── CLASSIC Template ───────────────────────────────────────────────────────────

function ClassicSection({ title }) {
  return (
    <div className="font-bold text-[11px] uppercase tracking-widest text-[#1f2937] border-b-2 border-[#1f2937] mb-2 mt-5 pb-0.5">
      {title}
    </div>
  )
}

export function ClassicTemplate({ resume }) {
  const pi = resume.personalInfo ?? {}
  return (
    <div className="font-serif text-[13px] text-slate-800 min-h-[1056px] bg-[#fdfaf5]">
      <div className="bg-[#1f2937] text-white px-12 py-8 text-center">
        {pi.profileImage && (
          <div className="flex justify-center mb-3">
            <img src={pi.profileImage} alt={fullName(pi)} className="h-20 w-20 rounded-full object-cover border-2 border-white/30" />
          </div>
        )}
        <h1 className="text-2xl font-bold tracking-wide">{fullName(pi)}</h1>
        {pi.headline && <p className="text-slate-300 mt-1 text-sm">{pi.headline}</p>}
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 mt-3 text-[11px] text-slate-300">
          {pi.email && <span>{pi.email}</span>}
          {pi.phone && <span>{pi.phone}</span>}
          {(pi.city || pi.country) && <span>{loc(pi.city, pi.country)}</span>}
          {pi.linkedinUrl && <a href={pi.linkedinUrl} target="_blank" rel="noreferrer" className="hover:text-white underline">LinkedIn</a>}
          {pi.githubUrl && <a href={pi.githubUrl} target="_blank" rel="noreferrer" className="hover:text-white underline">GitHub</a>}
          {(pi.portfolioUrl || pi.websiteUrl) && <a href={pi.portfolioUrl || pi.websiteUrl} target="_blank" rel="noreferrer" className="hover:text-white underline">Portfolio</a>}
        </div>
      </div>

      <div className="px-12 py-6">
        {resume.summary && (<>
          <ClassicSection title="Professional Summary" />
          <p className="text-slate-700 leading-relaxed whitespace-pre-line">{resume.summary}</p>
        </>)}

        {resume.workExperiences?.length > 0 && (<>
          <ClassicSection title="Professional Experience" />
          <div className="space-y-4">
            {resume.workExperiences.map((w, idx) => (
              <div key={w.id ?? idx}>
                <div className="flex justify-between items-baseline gap-2">
                  <span className="font-bold">{w.jobTitle} — {w.companyName}</span>
                  <span className="text-slate-500 text-xs italic shrink-0">{fmtRange(w.startDate, w.endDate, w.isCurrentJob)}</span>
                </div>
                {workLoc(w) && <div className="text-slate-500 text-xs italic">{workLoc(w)}</div>}
                {w.description && <p className="text-slate-700 mt-1 leading-relaxed whitespace-pre-line">{w.description}</p>}
                {w.technologies?.length > 0 && (
                  <p className="text-slate-600 text-xs mt-1 italic">Technologies: {w.technologies.join(", ")}</p>
                )}
              </div>
            ))}
          </div>
        </>)}

        {resume.educations?.length > 0 && (<>
          <ClassicSection title="Education" />
          <div className="space-y-3">
            {resume.educations.map((e, idx) => (
              <div key={e.id ?? idx}>
                <div className="flex justify-between items-baseline gap-2">
                  <span className="font-bold">{e.degree}{e.fieldOfStudy ? `, ${e.fieldOfStudy}` : ""}</span>
                  <span className="text-slate-500 text-xs italic shrink-0">{fmtRange(e.startDate, e.endDate, e.isCurrentlyStudying)}</span>
                </div>
                <div className="italic text-slate-600 text-xs">
                  {e.institutionName}{loc(e.city, e.country) ? ` · ${loc(e.city, e.country)}` : ""}{eduGrade(e) ? ` · Grade: ${eduGrade(e)}` : ""}
                </div>
                {e.description && <p className="text-slate-700 text-xs mt-0.5 whitespace-pre-line">{e.description}</p>}
              </div>
            ))}
          </div>
        </>)}

        {resume.skills?.length > 0 && (<>
          <ClassicSection title="Skills" />
          <p className="text-slate-700 leading-relaxed">{resume.skills.map((s) => s.skillName).join(" · ")}</p>
        </>)}

        {resume.projects?.length > 0 && (<>
          <ClassicSection title="Projects" />
          <div className="space-y-3">
            {resume.projects.map((p, idx) => (
              <div key={p.id ?? idx}>
                <div className="flex justify-between items-baseline gap-2">
                  <span className="font-bold">{projName(p)}</span>
                  <span className="text-slate-500 text-xs italic shrink-0">{fmtRange(p.startDate, p.endDate, p.isOngoing)}</span>
                </div>
                {p.description && <p className="text-slate-700 mt-0.5 leading-relaxed whitespace-pre-line">{p.description}</p>}
                {p.technologies?.length > 0 && (
                  <p className="text-slate-600 text-xs italic mt-0.5">Technologies: {p.technologies.join(", ")}</p>
                )}
              </div>
            ))}
          </div>
        </>)}

        {resume.certifications?.length > 0 && (<>
          <ClassicSection title="Certifications" />
          <div className="space-y-2">
            {resume.certifications.map((c, idx) => (
              <div key={c.id ?? idx} className="flex justify-between items-baseline gap-2">
                <span className="font-bold">{certName(c)} — {c.issuingOrganization}</span>
                <span className="text-slate-500 text-xs italic shrink-0">{fmt(c.issueDate)}</span>
              </div>
            ))}
          </div>
        </>)}

        {resume.awards?.length > 0 && (<>
          <ClassicSection title="Awards & Honours" />
          <div className="space-y-2">
            {resume.awards.map((a, idx) => (
              <div key={a.id ?? idx}>
                <div className="flex justify-between items-baseline gap-2">
                  <span className="font-bold">{awardTitle(a)}{awardOrg(a) ? ` — ${awardOrg(a)}` : ""}</span>
                  <span className="text-slate-500 text-xs italic shrink-0">{fmt(a.awardDate)}</span>
                </div>
                {a.description && <p className="text-slate-700 text-xs mt-0.5">{a.description}</p>}
              </div>
            ))}
          </div>
        </>)}

        {resume.languages?.length > 0 && (<>
          <ClassicSection title="Languages" />
          <p className="text-slate-700">
            {resume.languages.map((l) =>
              `${l.languageName}${langProf(l) ? ` (${LANG_LBL[langProf(l)] ?? langProf(l)})` : ""}`
            ).join(" · ")}
          </p>
        </>)}
      </div>
    </div>
  )
}

// ── MODERN Template ────────────────────────────────────────────────────────────

function ModernSectionTitle({ title, light = false }) {
  return (
    <div className="flex items-center gap-2 mb-2 mt-4">
      <div className={`h-2 w-2 rounded-full shrink-0 ${light ? "bg-blue-300" : "bg-[#1e40af]"}`} />
      <span className={`text-[10px] font-bold uppercase tracking-wider ${light ? "text-blue-200" : "text-[#1e40af]"}`}>
        {title}
      </span>
      <div className={`flex-1 h-px ${light ? "bg-blue-500/40" : "bg-[#bfdbfe]"}`} />
    </div>
  )
}

export function ModernTemplate({ resume }) {
  const pi = resume.personalInfo ?? {}
  const initials = [(pi.firstName?.[0] ?? ""), (pi.lastName?.[0] ?? "")].join("")
  return (
    <div className="font-sans text-[12px] text-slate-800 min-h-[1056px] flex bg-white">
      <div className="w-[34%] bg-[#1e3a8a] text-white p-7 flex flex-col">
        <div className="h-20 w-20 rounded-full bg-blue-300/20 border-2 border-blue-300 flex items-center justify-center mx-auto mb-4 text-xl font-bold text-blue-100 overflow-hidden">
          {pi.profileImage
            ? <img src={pi.profileImage} alt={fullName(pi)} className="h-full w-full object-cover" />
            : (initials || "?")}
        </div>
        <h1 className="text-[15px] font-bold text-center leading-tight">{fullName(pi)}</h1>
        {pi.headline && <p className="text-blue-300 text-[11px] text-center mt-1">{pi.headline}</p>}

        <ModernSectionTitle title="Contact" light />
        <div className="space-y-1.5 text-[11px] text-blue-100">
          {pi.email && <div className="flex items-start gap-1.5"><Mail className="h-3 w-3 mt-0.5 shrink-0" /><span className="break-all">{pi.email}</span></div>}
          {pi.phone && <div className="flex items-center gap-1.5"><Phone className="h-3 w-3 shrink-0" />{pi.phone}</div>}
          {(pi.city || pi.country) && <div className="flex items-center gap-1.5"><MapPin className="h-3 w-3 shrink-0" />{loc(pi.city, pi.country)}</div>}
          {pi.linkedinUrl && <div className="flex items-center gap-1.5"><LinkedInLogoIcon className="h-3 w-3 shrink-0" /><a href={pi.linkedinUrl} target="_blank" rel="noreferrer" className="hover:text-white break-all">LinkedIn</a></div>}
          {pi.githubUrl && <div className="flex items-center gap-1.5"><GitHubLogoIcon className="h-3 w-3 shrink-0" /><a href={pi.githubUrl} target="_blank" rel="noreferrer" className="hover:text-white break-all">GitHub</a></div>}
          {(pi.portfolioUrl || pi.websiteUrl) && <div className="flex items-center gap-1.5"><Globe className="h-3 w-3 shrink-0" /><a href={pi.portfolioUrl || pi.websiteUrl} target="_blank" rel="noreferrer" className="hover:text-white break-all">Portfolio</a></div>}
        </div>

        {resume.skills?.length > 0 && (<>
          <ModernSectionTitle title="Skills" light />
          <div className="space-y-1.5">
            {resume.skills.map((s, idx) => (
              <div key={s.id ?? idx}>
                <div className="flex justify-between text-[10px] text-blue-100 mb-0.5">
                  <span>{s.skillName}</span>
                  {s.proficiencyLevel && (
                    <span className="text-blue-300">
                      {s.proficiencyLevel.charAt(0) + s.proficiencyLevel.slice(1).toLowerCase()}
                    </span>
                  )}
                </div>
                <div className="h-1.5 bg-blue-900/50 rounded-full">
                  <div className="h-full bg-blue-300 rounded-full" style={{ width: `${PROF_PCT[s.proficiencyLevel] ?? 50}%` }} />
                </div>
              </div>
            ))}
          </div>
        </>)}

        {resume.languages?.length > 0 && (<>
          <ModernSectionTitle title="Languages" light />
          <div className="space-y-1 text-[11px]">
            {resume.languages.map((l, idx) => (
              <div key={l.id ?? idx} className="flex justify-between text-blue-100">
                <span>{l.languageName}</span>
                {langProf(l) && <span className="text-blue-300">{LANG_LBL[langProf(l)] ?? langProf(l)}</span>}
              </div>
            ))}
          </div>
        </>)}

        {resume.certifications?.length > 0 && (<>
          <ModernSectionTitle title="Certifications" light />
          <div className="space-y-2 text-[11px] text-blue-100">
            {resume.certifications.map((c, idx) => (
              <div key={c.id ?? idx}>
                <div className="font-medium">{certName(c)}</div>
                <div className="text-blue-300">{c.issuingOrganization}{c.issueDate ? ` · ${fmt(c.issueDate)}` : ""}</div>
              </div>
            ))}
          </div>
        </>)}

        {resume.awards?.length > 0 && (<>
          <ModernSectionTitle title="Awards" light />
          <div className="space-y-2 text-[11px] text-blue-100">
            {resume.awards.map((a, idx) => (
              <div key={a.id ?? idx}>
                <div className="font-medium">{awardTitle(a)}</div>
                <div className="text-blue-300">{awardOrg(a)}{a.awardDate ? ` · ${fmt(a.awardDate)}` : ""}</div>
              </div>
            ))}
          </div>
        </>)}
      </div>

      <div className="flex-1 bg-white text-slate-800 p-8">
        {resume.summary && (<>
          <ModernSectionTitle title="Profile" />
          <p className="text-slate-700 leading-relaxed text-[13px] whitespace-pre-line">{resume.summary}</p>
        </>)}

        {resume.workExperiences?.length > 0 && (<>
          <ModernSectionTitle title="Work Experience" />
          <div className="space-y-4">
            {resume.workExperiences.map((w, idx) => (
              <div key={w.id ?? idx}>
                <div className="flex justify-between items-baseline gap-2">
                  <span className="font-bold text-slate-900">{w.jobTitle}</span>
                  <span className="text-[11px] text-slate-500 shrink-0">{fmtRange(w.startDate, w.endDate, w.isCurrentJob)}</span>
                </div>
                <div className="text-[#1e40af] text-[11px] font-medium">
                  {w.companyName}{workLoc(w) ? ` · ${workLoc(w)}` : ""}
                </div>
                {w.description && <p className="text-slate-700 mt-1 leading-relaxed whitespace-pre-line">{w.description}</p>}
                {w.technologies?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {w.technologies.map((t) => (
                      <span key={t} className="text-[10px] bg-blue-50 text-blue-700 border border-blue-200 rounded px-1.5 py-0.5">{t}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>)}

        {resume.educations?.length > 0 && (<>
          <ModernSectionTitle title="Education" />
          <div className="space-y-3">
            {resume.educations.map((e, idx) => (
              <div key={e.id ?? idx}>
                <div className="flex justify-between items-baseline gap-2">
                  <span className="font-bold text-slate-900">{e.degree}{e.fieldOfStudy ? `, ${e.fieldOfStudy}` : ""}</span>
                  <span className="text-[11px] text-slate-500 shrink-0">{fmtRange(e.startDate, e.endDate, e.isCurrentlyStudying)}</span>
                </div>
                <div className="text-[#1e40af] text-[11px] font-medium">
                  {e.institutionName}{loc(e.city, e.country) ? ` · ${loc(e.city, e.country)}` : ""}{eduGrade(e) ? ` · Grade: ${eduGrade(e)}` : ""}
                </div>
                {e.description && <p className="text-slate-700 mt-0.5 text-xs whitespace-pre-line">{e.description}</p>}
              </div>
            ))}
          </div>
        </>)}

        {resume.projects?.length > 0 && (<>
          <ModernSectionTitle title="Projects" />
          <div className="space-y-3">
            {resume.projects.map((p, idx) => (
              <div key={p.id ?? idx}>
                <div className="flex justify-between items-baseline gap-2">
                  <span className="font-bold text-slate-900 flex items-center gap-2">
                    {projName(p)}
                    {p.projectUrl && <a href={p.projectUrl} target="_blank" rel="noreferrer" className="text-[#1e40af] text-[11px] font-normal">Live ↗</a>}
                    {p.sourceCodeUrl && <a href={p.sourceCodeUrl} target="_blank" rel="noreferrer" className="text-[#1e40af] text-[11px] font-normal">Code ↗</a>}
                  </span>
                  <span className="text-[11px] text-slate-500 shrink-0">{fmtRange(p.startDate, p.endDate, p.isOngoing)}</span>
                </div>
                {p.description && <p className="text-slate-700 mt-0.5 leading-relaxed whitespace-pre-line">{p.description}</p>}
                {p.technologies?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {p.technologies.map((t) => (
                      <span key={t} className="text-[10px] bg-blue-50 text-blue-700 border border-blue-200 rounded px-1.5 py-0.5">{t}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>)}
      </div>
    </div>
  )
}

// ── MINIMAL Template ───────────────────────────────────────────────────────────

function MinSection({ title }) {
  return (
    <div className="mt-6 mb-2">
      <div className="text-[9px] uppercase tracking-[0.25em] text-slate-400 mb-1">{title}</div>
      <div className="h-px bg-slate-200" />
    </div>
  )
}

export function MinimalTemplate({ resume }) {
  const pi = resume.personalInfo ?? {}
  return (
    <div className="font-sans text-[13px] text-slate-800 px-14 py-12 min-h-[1056px] bg-white">
      <div className="mb-1 flex items-start justify-between gap-6">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-slate-900">{fullName(pi)}</h1>
          {pi.headline && <p className="text-slate-500 mt-1 text-sm">{pi.headline}</p>}
          <div className="flex flex-wrap gap-x-5 gap-y-1 mt-2 text-[11px] text-slate-500">
            {pi.email && <span>{pi.email}</span>}
            {pi.phone && <span>{pi.phone}</span>}
            {(pi.city || pi.country) && <span>{loc(pi.city, pi.country)}</span>}
            {pi.linkedinUrl && <a href={pi.linkedinUrl} target="_blank" rel="noreferrer" className="hover:text-slate-700">LinkedIn</a>}
            {pi.githubUrl && <a href={pi.githubUrl} target="_blank" rel="noreferrer" className="hover:text-slate-700">GitHub</a>}
            {(pi.portfolioUrl || pi.websiteUrl) && <a href={pi.portfolioUrl || pi.websiteUrl} target="_blank" rel="noreferrer" className="hover:text-slate-700">Portfolio</a>}
          </div>
        </div>
        {pi.profileImage && (
          <img src={pi.profileImage} alt={fullName(pi)} className="h-20 w-20 rounded-full object-cover border border-slate-200 shrink-0" />
        )}
      </div>

      {resume.summary && (<>
        <MinSection title="About" />
        <p className="text-slate-600 leading-relaxed whitespace-pre-line">{resume.summary}</p>
      </>)}

      {resume.workExperiences?.length > 0 && (<>
        <MinSection title="Experience" />
        <div className="space-y-5">
          {resume.workExperiences.map((w, idx) => (
            <div key={w.id ?? idx}>
              <div className="flex justify-between items-baseline gap-2">
                <span className="font-semibold text-slate-900">{w.jobTitle} · {w.companyName}</span>
                <span className="text-[11px] text-slate-400 shrink-0">{fmtRange(w.startDate, w.endDate, w.isCurrentJob)}</span>
              </div>
              {workLoc(w) && <div className="text-slate-400 text-[11px]">{workLoc(w)}</div>}
              {w.description && <p className="text-slate-600 mt-1.5 leading-relaxed whitespace-pre-line">{w.description}</p>}
              {w.technologies?.length > 0 && (
                <p className="text-[11px] text-slate-400 mt-1">{w.technologies.join(" · ")}</p>
              )}
            </div>
          ))}
        </div>
      </>)}

      {resume.educations?.length > 0 && (<>
        <MinSection title="Education" />
        <div className="space-y-3">
          {resume.educations.map((e, idx) => (
            <div key={e.id ?? idx}>
              <div className="flex justify-between items-baseline gap-2">
                <span className="font-semibold text-slate-900">
                  {e.degree}{e.fieldOfStudy ? `, ${e.fieldOfStudy}` : ""} · {e.institutionName}
                </span>
                <span className="text-[11px] text-slate-400 shrink-0">{fmtRange(e.startDate, e.endDate, e.isCurrentlyStudying)}</span>
              </div>
              {eduGrade(e) && <div className="text-slate-400 text-[11px]">Grade: {eduGrade(e)}</div>}
              {e.description && <p className="text-slate-600 text-[12px] mt-0.5 whitespace-pre-line">{e.description}</p>}
            </div>
          ))}
        </div>
      </>)}

      {resume.skills?.length > 0 && (<>
        <MinSection title="Skills" />
        <p className="text-slate-600">{resume.skills.map((s) => s.skillName).join(" · ")}</p>
      </>)}

      {resume.projects?.length > 0 && (<>
        <MinSection title="Projects" />
        <div className="space-y-3">
          {resume.projects.map((p, idx) => (
            <div key={p.id ?? idx}>
              <div className="flex justify-between items-baseline gap-2">
                <span className="font-semibold text-slate-900">
                  {projName(p)}
                  {p.projectUrl && <a href={p.projectUrl} target="_blank" rel="noreferrer" className="ml-2 text-slate-400 hover:text-slate-700 text-[11px] font-normal">Live ↗</a>}
                </span>
                <span className="text-[11px] text-slate-400 shrink-0">{fmtRange(p.startDate, p.endDate, p.isOngoing)}</span>
              </div>
              {p.description && <p className="text-slate-600 mt-0.5 leading-relaxed whitespace-pre-line">{p.description}</p>}
              {p.technologies?.length > 0 && (
                <p className="text-[11px] text-slate-400 mt-0.5">{p.technologies.join(" · ")}</p>
              )}
            </div>
          ))}
        </div>
      </>)}

      {resume.certifications?.length > 0 && (<>
        <MinSection title="Certifications" />
        <div className="space-y-2">
          {resume.certifications.map((c, idx) => (
            <div key={c.id ?? idx} className="flex justify-between items-baseline gap-2">
              <span className="text-slate-700">{certName(c)} · {c.issuingOrganization}</span>
              <span className="text-[11px] text-slate-400 shrink-0">{fmt(c.issueDate)}</span>
            </div>
          ))}
        </div>
      </>)}

      {resume.awards?.length > 0 && (<>
        <MinSection title="Awards" />
        <div className="space-y-2">
          {resume.awards.map((a, idx) => (
            <div key={a.id ?? idx} className="flex justify-between items-baseline gap-2">
              <span className="text-slate-700">{awardTitle(a)}{awardOrg(a) ? ` · ${awardOrg(a)}` : ""}</span>
              <span className="text-[11px] text-slate-400 shrink-0">{fmt(a.awardDate)}</span>
            </div>
          ))}
        </div>
      </>)}

      {resume.languages?.length > 0 && (<>
        <MinSection title="Languages" />
        <p className="text-slate-600">
          {resume.languages.map((l) =>
            `${l.languageName}${langProf(l) ? ` (${LANG_LBL[langProf(l)] ?? langProf(l)})` : ""}`
          ).join(" · ")}
        </p>
      </>)}
    </div>
  )
}

// ── CREATIVE Template ──────────────────────────────────────────────────────────

function CrtSection({ title }) {
  return (
    <div className="flex items-center gap-2 mt-5 mb-2">
      <div className="h-3.5 w-1 rounded-full bg-[#7c3aed]" />
      <span className="font-bold text-[#7c3aed] text-[10px] uppercase tracking-wider">{title}</span>
    </div>
  )
}

export function CreativeTemplate({ resume }) {
  const pi = resume.personalInfo ?? {}
  return (
    <div className="font-sans text-[13px] text-slate-800 min-h-[1056px] bg-[#f5f3ff]">
      <div className="bg-linear-to-br from-[#7c3aed] to-[#4f46e5] text-white px-12 py-10 relative overflow-hidden">
        <div className="absolute -top-12 -right-12 h-48 w-48 rounded-full bg-white/10" />
        <div className="absolute -bottom-6 -left-6 h-28 w-28 rounded-full bg-white/5" />
        <div className="relative flex items-start justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold">{fullName(pi)}</h1>
            {pi.headline && <p className="text-purple-200 mt-1 text-base">{pi.headline}</p>}
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 mt-3 text-sm text-purple-200">
              {pi.email && <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 shrink-0" />{pi.email}</span>}
              {pi.phone && <span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 shrink-0" />{pi.phone}</span>}
              {(pi.city || pi.country) && <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 shrink-0" />{loc(pi.city, pi.country)}</span>}
              {pi.linkedinUrl && <a href={pi.linkedinUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:text-white"><LinkedInLogoIcon className="h-3.5 w-3.5 shrink-0" />LinkedIn</a>}
              {pi.githubUrl && <a href={pi.githubUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:text-white"><GitHubLogoIcon className="h-3.5 w-3.5 shrink-0" />GitHub</a>}
              {(pi.portfolioUrl || pi.websiteUrl) && <a href={pi.portfolioUrl || pi.websiteUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 hover:text-white"><Globe className="h-3.5 w-3.5 shrink-0" />Portfolio</a>}
            </div>
          </div>
          {pi.profileImage && (
            <img src={pi.profileImage} alt={fullName(pi)} className="h-24 w-24 rounded-full object-cover border-4 border-white/30 shrink-0" />
          )}
        </div>
      </div>

      <div className="px-12 py-6">
        {resume.summary && (
          <div className="bg-violet-100 border-l-4 border-[#7c3aed] rounded-r-lg p-4 mt-2">
            <p className="font-semibold text-[#7c3aed] text-[10px] uppercase tracking-wider mb-1">Profile</p>
            <p className="text-slate-700 leading-relaxed whitespace-pre-line">{resume.summary}</p>
          </div>
        )}

        {resume.workExperiences?.length > 0 && (<>
          <CrtSection title="Experience" />
          <div className="space-y-4">
            {resume.workExperiences.map((w, idx) => (
              <div key={w.id ?? idx} className="border-l-2 border-purple-200 pl-4">
                <div className="flex justify-between items-baseline gap-2">
                  <span className="font-bold text-slate-900">{w.jobTitle}</span>
                  <span className="text-[11px] text-purple-500 font-medium shrink-0">{fmtRange(w.startDate, w.endDate, w.isCurrentJob)}</span>
                </div>
                <div className="text-[#7c3aed] font-medium text-[11px]">
                  {w.companyName}{workLoc(w) ? ` · ${workLoc(w)}` : ""}
                </div>
                {w.description && <p className="text-slate-700 mt-1 leading-relaxed whitespace-pre-line">{w.description}</p>}
                {w.technologies?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {w.technologies.map((t) => (
                      <span key={t} className="text-[10px] bg-violet-100 text-violet-700 rounded-full px-2 py-0.5">{t}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>)}

        {resume.educations?.length > 0 && (<>
          <CrtSection title="Education" />
          <div className="space-y-3">
            {resume.educations.map((e, idx) => (
              <div key={e.id ?? idx} className="border-l-2 border-purple-200 pl-4">
                <div className="flex justify-between items-baseline gap-2">
                  <span className="font-bold text-slate-900">{e.degree}{e.fieldOfStudy ? `, ${e.fieldOfStudy}` : ""}</span>
                  <span className="text-[11px] text-purple-500 font-medium shrink-0">{fmtRange(e.startDate, e.endDate, e.isCurrentlyStudying)}</span>
                </div>
                <div className="text-[#7c3aed] font-medium text-[11px]">
                  {e.institutionName}{loc(e.city, e.country) ? ` · ${loc(e.city, e.country)}` : ""}{eduGrade(e) ? ` · Grade: ${eduGrade(e)}` : ""}
                </div>
                {e.description && <p className="text-slate-700 text-xs mt-0.5 whitespace-pre-line">{e.description}</p>}
              </div>
            ))}
          </div>
        </>)}

        {resume.skills?.length > 0 && (<>
          <CrtSection title="Skills" />
          <div className="flex flex-wrap gap-1.5">
            {resume.skills.map((s, idx) => (
              <span key={s.id ?? idx} className="text-xs bg-violet-200 text-violet-800 rounded-full px-3 py-1 font-medium">
                {s.skillName}
              </span>
            ))}
          </div>
        </>)}

        {resume.projects?.length > 0 && (<>
          <CrtSection title="Projects" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {resume.projects.map((p, idx) => (
              <div key={p.id ?? idx} className="bg-white rounded-xl border border-purple-100 p-4">
                <div className="flex justify-between items-baseline mb-1 gap-2">
                  <span className="font-bold text-slate-900">
                    {projName(p)}
                    {p.projectUrl && <a href={p.projectUrl} target="_blank" rel="noreferrer" className="ml-1 text-[#7c3aed]"><Globe className="inline h-3 w-3" /></a>}
                  </span>
                  <span className="text-[10px] text-purple-500 shrink-0">{fmtRange(p.startDate, p.endDate, p.isOngoing)}</span>
                </div>
                {p.description && <p className="text-slate-700 text-xs leading-relaxed whitespace-pre-line">{p.description}</p>}
                {p.technologies?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {p.technologies.map((t) => (
                      <span key={t} className="text-[10px] bg-violet-100 text-violet-700 rounded-full px-2 py-0.5">{t}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>)}

        {(resume.certifications?.length > 0 || resume.awards?.length > 0 || resume.languages?.length > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-2">
            {resume.certifications?.length > 0 && (
              <div>
                <CrtSection title="Certifications" />
                <div className="space-y-2">
                  {resume.certifications.map((c, idx) => (
                    <div key={c.id ?? idx} className="bg-white rounded-lg border border-purple-100 p-3">
                      <div className="font-medium text-slate-900 text-xs">{certName(c)}</div>
                      <div className="text-purple-600 text-[11px]">{c.issuingOrganization}</div>
                      {c.issueDate && <div className="text-slate-400 text-[10px]">{fmt(c.issueDate)}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {resume.awards?.length > 0 && (
              <div>
                <CrtSection title="Awards" />
                <div className="space-y-2">
                  {resume.awards.map((a, idx) => (
                    <div key={a.id ?? idx} className="bg-white rounded-lg border border-purple-100 p-3">
                      <div className="font-medium text-slate-900 text-xs">{awardTitle(a)}</div>
                      {awardOrg(a) && <div className="text-purple-600 text-[11px]">{awardOrg(a)}</div>}
                      {a.awardDate && <div className="text-slate-400 text-[10px]">{fmt(a.awardDate)}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {resume.languages?.length > 0 && (
              <div>
                <CrtSection title="Languages" />
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {resume.languages.map((l, idx) => (
                    <span key={l.id ?? idx} className="text-[11px] bg-violet-200 text-violet-800 rounded-full px-2.5 py-1">
                      {l.languageName}{langProf(l) ? ` · ${LANG_LBL[langProf(l)] ?? langProf(l)}` : ""}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export const TEMPLATE_MAP = {
  PROFESSIONAL: ProfessionalTemplate,
  CLASSIC:      ClassicTemplate,
  MODERN:       ModernTemplate,
  MINIMAL:      MinimalTemplate,
  CREATIVE:     CreativeTemplate,
}

export default function ResumePaper({ resume }) {
  if (!resume) return null
  const TemplateComp = TEMPLATE_MAP[resume.template] ?? ProfessionalTemplate
  return (
    <div className="resume-paper bg-white text-slate-900">
      <TemplateComp resume={resume} />
    </div>
  )
}
