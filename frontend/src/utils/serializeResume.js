import api from "@/store/api"

/**
 * Converts a structured builder resume into plain text for AI prompts.
 */
export function serializeResume(resume) {
  if (!resume) return ""
  const lines = []

  const pi = resume.personalInfo
  if (pi) {
    const name = pi.fullName || [pi.firstName, pi.lastName].filter(Boolean).join(" ")
    if (name) lines.push(`Name: ${name}`)
    if (pi.headline) lines.push(`Headline: ${pi.headline}`)
    if (pi.email) lines.push(`Email: ${pi.email}`)
    if (pi.phone) lines.push(`Phone: ${pi.phone}`)
    const loc = pi.location || [pi.city, pi.country].filter(Boolean).join(", ")
    if (loc) lines.push(`Location: ${loc}`)
    if (pi.linkedIn || pi.linkedinUrl) lines.push(`LinkedIn: ${pi.linkedIn || pi.linkedinUrl}`)
    if (pi.github || pi.githubUrl) lines.push(`GitHub: ${pi.github || pi.githubUrl}`)
  }

  if (resume.summary) lines.push(`\nSummary:\n${resume.summary}`)

  if (resume.workExperiences?.length) {
    lines.push("\nWork Experience:")
    resume.workExperiences.forEach((w) => {
      lines.push(`  - ${w.jobTitle} at ${w.companyName} (${w.startDate || "?"} - ${w.isCurrentJob ? "Present" : (w.endDate || "Present")})`)
      if (w.description) lines.push(`    ${w.description}`)
    })
  }

  if (resume.educations?.length) {
    lines.push("\nEducation:")
    resume.educations.forEach((e) => {
      lines.push(`  - ${e.degree || ""} in ${e.fieldOfStudy || ""} from ${e.institutionName || ""} (${e.startDate || e.startYear || ""} - ${e.endDate || e.endYear || ""})`)
    })
  }

  if (resume.skills?.length) {
    const skillNames = resume.skills.map((s) => (typeof s === "string" ? s : s.skillName || s.name || ""))
    const cleaned = skillNames.filter(Boolean)
    if (cleaned.length) lines.push(`\nSkills: ${cleaned.join(", ")}`)
  }

  if (resume.certifications?.length) {
    lines.push("\nCertifications:")
    resume.certifications.forEach((c) => lines.push(`  - ${c.name} (${c.issuer || ""})`))
  }

  if (resume.projects?.length) {
    lines.push("\nProjects:")
    resume.projects.forEach((p) => {
      lines.push(`  - ${p.projectName || p.title || p.name || ""}`)
      if (p.description) lines.push(`    ${p.description}`)
    })
  }

  return lines.join("\n").trim()
}

/**
 * Fetches an uploaded resume file as a File object via the authenticated API gateway.
 */
export async function fetchUploadedResumeAsFile(resume) {
  const res = await api.get(`/api/resumes/${resume.id}/file`, { responseType: "blob" })
  const fileName = resume.uploadedFileName || `${resume.title || "resume"}.pdf`
  const mimeType = res.data.type || "application/pdf"
  return new File([res.data], fileName, { type: mimeType })
}

/**
 * Resolves resume plain text for either a structured builder resume or an uploaded PDF/DOC/DOCX resume.
 */
export async function resolveResumeText(resume) {
  if (!resume) return ""
  if (resume.uploadedFileUrl) {
    const file = await fetchUploadedResumeAsFile(resume)
    const formData = new FormData()
    formData.append("file", file)
    const { data } = await api.post("/api/ai/resume/extract-text", formData)
    return data?.data?.content || ""
  }
  return serializeResume(resume)
}
