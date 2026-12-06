package com.noir.job.service;

import com.noir.job.client.GeminiClient;
import com.noir.job.dto.request.CareerFeedbackRequest;
import com.noir.job.dto.request.GenerateFullResumeRequest;
import com.noir.job.dto.request.ResumeExtractBytesRequest;
import com.noir.job.dto.request.ResumeImprovementRequest;
import com.noir.job.dto.request.ResumeParseRequest;
import com.noir.job.dto.request.ResumeSummaryRequest;
import com.noir.job.dto.request.WorkExperienceBulletRequest;
import com.noir.job.dto.response.AiTextResponse;
import com.noir.job.dto.response.CareerFeedbackResponse;
import com.noir.job.dto.response.GeneratedFullResumeResponse;
import com.noir.job.dto.response.ResumeAnalysisResponse;
import com.noir.job.dto.response.ResumeImprovementResponse;
import com.noir.job.dto.response.ResumeParseResponse;
import com.noir.job.dto.response.WorkExperienceBulletsResponse;
import com.noir.job.exception.ResumeAnalysisException;
import com.noir.job.util.ResumeTextExtractor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.Base64;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ResumeAiService {

    private final GeminiClient geminiClient;

    private static final String SYSTEM = """
            You are a senior resume writer and career coach with 15+ years of experience in the Indian tech job market.
            You specialize in ATS-optimized resumes, career coaching, and professional branding.
            Always be specific and results-oriented. Never use generic phrases like "hard-working", "team player", or "passionate".
            When asked for JSON, respond ONLY with valid JSON — no explanation, no markdown fences.
            """;

    // ==================== Phase 1: Professional Summary Generator ====================

    public AiTextResponse generateProfessionalSummary(ResumeSummaryRequest req) {
        String experiences = req.getWorkExperiences() != null
                ? req.getWorkExperiences().stream()
                        .map(e -> e.getJobTitle() + " at " + e.getCompany()
                                + (e.getDescription() != null && !e.getDescription().isBlank() ?
                                ": " + e.getDescription() : ""))
                        .collect(Collectors.joining("; "))
                : "Not provided";
        String skills = req.getSkills() != null ? String.join(", ", req.getSkills()) : "Not provided";
        String educations = req.getEducations() != null
                ? req.getEducations().stream()
                        .map(e -> e.getDegree()
                                + (e.getFieldOfStudy() != null ? " in " + e.getFieldOfStudy() : "")
                                + (e.getInstitutionName() != null ? " from " + e.getInstitutionName() : ""))
                        .collect(Collectors.joining("; "))
                : "Not provided";

        String prompt = """
                Write a compelling professional summary for a resume.

                Candidate Profile:
                - Target Job Title: %s
                - Years of Experience: %d
                - Work Experience: %s
                - Key Skills: %s
                - Education: %s

                Write a 3-4 sentence professional summary that:
                1. Opens with seniority level and area of expertise
                2. Highlights 2-3 key achievements or strengths with impact
                3. Mentions specific technical skills relevant to the target role
                4. Ends with a value proposition or career goal

                Rules:
                - Write in first person (no "I" at the start)
                - Be specific and results-oriented
                - Keep it under 80 words
                - Make it ATS-friendly
                """.formatted(
                req.getTargetJobTitle() != null ? req.getTargetJobTitle() : "Software Developer",
                req.getYearsOfExperience() != null ? req.getYearsOfExperience() : 0,
                experiences, skills, educations
        );

        return AiTextResponse.builder()
                .content(geminiClient.generateText(SYSTEM, prompt))
                .build();
    }

    // ==================== Phase 2: Work Experience Bullet Generator ====================

    public WorkExperienceBulletsResponse generateWorkExperienceBullets(WorkExperienceBulletRequest req) {
        String prompt = """
                Transform this work experience into powerful, ATS-friendly resume bullet points.

                Role: %s at %s
                Raw Description: %s
                Achievements/Hints: %s

                Generate exactly 4-5 bullet points that:
                1. Start with strong action verbs (Developed, Led, Implemented, Architected, Optimized, Reduced, Increased, Delivered, Built, Designed)
                2. Include quantifiable metrics where possible (percentages, numbers, time saved)
                3. Highlight business impact and technical achievements
                4. Are concise (under 20 words each)
                5. Are ATS-friendly with relevant keywords

                {
                  "bullets": ["bullet point 1", "bullet point 2", "bullet point 3", "bullet point 4", "bullet point 5"]
                }
                """.formatted(
                req.getJobTitle(),
                req.getCompany() != null ? req.getCompany() : "the company",
                req.getRawDescription(),
                req.getAchievementsHint() != null ? req.getAchievementsHint() : "None"
        );

        return geminiClient.generateJson(SYSTEM, prompt, WorkExperienceBulletsResponse.class);
    }

    // ==================== Phase 3: Resume PDF Parser ====================

    public ResumeParseResponse parseResume(ResumeParseRequest req) {
        String prompt = """
                Parse this resume text and extract all structured information.

                Resume Text:
                %s

                Extract all available information and return JSON in this exact structure:
                {
                  "personalInfo": { "fullName": "", "email": "", "phone": "", "location": "", "linkedIn": "", "github": "", "website": "" },
                  "summary": "",
                  "workExperiences": [
                    { "companyName": "", "jobTitle": "", "startDate": "YYYY-MM", "endDate": "YYYY-MM or null if current", "isCurrent": false, "description": "" }
                  ],
                  "educations": [
                    { "schoolName": "", "degree": "", "field": "", "startDate": "YYYY-MM", "endDate": "YYYY-MM" }
                  ],
                  "skills": ["skill1", "skill2"],
                  "certifications": [
                    { "name": "", "issuer": "", "issueDate": "YYYY-MM" }
                  ],
                  "languages": [
                    { "language": "", "proficiency": "BASIC or INTERMEDIATE or ADVANCED or NATIVE" }
                  ]
                }

                Rules:
                - Use null for missing fields
                - Dates in YYYY-MM format
                - If current job, set endDate to null and isCurrent to true
                - Extract all skills mentioned anywhere in the resume
                """.formatted(req.getResumeText());

        return geminiClient.generateJson(SYSTEM, prompt, ResumeParseResponse.class);
    }

    // ==================== AI Career Feedback Engine ====================

    public CareerFeedbackResponse getCareerFeedback(CareerFeedbackRequest req) {
        String prompt = """
                Analyze this resume and deliver an honest, actionable career feedback report.

                Target Job Title (if provided): %s
                Resume Content:
                %s

                {
                  "profileStrength": 65,
                  "shortlistingIssues": ["Reason 1 why recruiters are skipping this profile", "Reason 2", "Reason 3"],
                  "improvements": [
                    { "area": "Skills | Summary | Experience | Education | Projects | General", "issue": "What specifically is weak or missing", "action": "Concrete step the candidate should take to fix it", "priority": "HIGH | MEDIUM | LOW" }
                  ],
                  "targetJobs": [
                    { "jobTitle": "Recommended Job Title", "reason": "Why this role suits the current profile", "skillMatch": "HIGH | MEDIUM | LOW" }
                  ],
                  "overallSummary": "2-3 sentences of honest, encouraging career advice"
                }

                Rules:
                - profileStrength: integer 0-100 reflecting overall job market readiness
                - shortlistingIssues: 3-5 candid reasons a recruiter would skip this resume
                - improvements: 4-6 items ordered by priority descending
                - targetJobs: 3-5 realistic job titles matching current skills and experience level
                - Be specific — mention actual skills, tools, or sections by name
                """.formatted(
                req.getTargetJobTitle() != null ? req.getTargetJobTitle() : "Not specified",
                req.getResumeContent()
        );

        return geminiClient.generateJson(SYSTEM, prompt, CareerFeedbackResponse.class);
    }

    // ==================== Phase 4: Resume Improvement Tips ====================

    public ResumeImprovementResponse getResumeImprovementTips(ResumeImprovementRequest req) {
        String prompt = """
                Analyze this resume and provide specific, actionable improvement suggestions.

                Target Job Title: %s

                Resume Content:
                %s

                {
                  "overallScore": 72,
                  "improvements": [
                    { "section": "Summary or Experience or Skills or Education or General", "issue": "What is wrong or missing", "suggestion": "Specific action to fix it", "priority": "High or Medium or Low" }
                  ],
                  "strengths": ["what is already good about this resume"],
                  "summary": "2-sentence overall assessment"
                }

                Provide 4-6 specific improvements. Score should be 0-100.
                """.formatted(
                req.getTargetJobTitle() != null ? req.getTargetJobTitle() : "Not specified",
                req.getResumeContent()
        );

        return geminiClient.generateJson(SYSTEM, prompt, ResumeImprovementResponse.class);
    }

    // ==================== Resume File Extractor & Full Analyzer ====================

    public AiTextResponse extractResumeText(MultipartFile file) {
        String extractedText = ResumeTextExtractor.extract(file);
        return AiTextResponse.builder()
                .content(extractedText)
                .build();
    }

    public AiTextResponse extractResumeTextFromBytes(ResumeExtractBytesRequest req) {
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(req.getContentBase64());
        } catch (IllegalArgumentException ex) {
            throw new ResumeAnalysisException("Invalid base64 resume file content");
        }
        String extractedText = ResumeTextExtractor.extract(bytes, req.getFileName());
        return AiTextResponse.builder()
                .content(extractedText)
                .build();
    }

    public ResumeAnalysisResponse analyzeResumeFile(MultipartFile file, String targetJobTitle) {
        String fileName = ResumeTextExtractor.sanitizeFileName(file != null ? file.getOriginalFilename() : null);
        String extractedText = ResumeTextExtractor.extract(file);
        return analyzeResumeText(extractedText, targetJobTitle, fileName);
    }

    public ResumeAnalysisResponse analyzeResumeText(String resumeContent, String targetJobTitle, String fileName) {
        String prompt = """
                Analyze this resume thoroughly for ATS readiness, clarity, impact, and role fit.

                Target Job Title (if provided): %s

                Resume Content:
                %s

                Return JSON with this exact structure:
                {
                  "overallScore": 78,
                  "summary": "2-3 sentence overall assessment of this resume's strengths and readiness",
                  "strengths": [
                    "Specific strength 1 referencing actual skills/projects/experience from the resume",
                    "Specific strength 2",
                    "Specific strength 3"
                  ],
                  "improvements": [
                    {
                      "section": "Summary | Experience | Skills | Projects | Education | Formatting | General",
                      "issue": "Specific gap or weakness found in this resume",
                      "suggestion": "Concrete, actionable change the candidate should make",
                      "priority": "HIGH | MEDIUM | LOW"
                    }
                  ],
                  "keywords": ["DetectedSkill1", "DetectedSkill2", "DetectedTool3"]
                }

                Rules:
                - overallScore: integer 0-100
                - strengths: 3-5 concrete strengths grounded in the resume text
                - improvements: 4-6 specific improvements ordered from HIGH to LOW priority
                - keywords: 6-15 key technical skills, tools, frameworks, or domain keywords actually present in the resume
                """.formatted(
                targetJobTitle != null && !targetJobTitle.isBlank() ? targetJobTitle.trim() : "Not specified",
                resumeContent
        );

        ResumeAnalysisResponse analysis = geminiClient.generateJson(SYSTEM, prompt, ResumeAnalysisResponse.class);
        analysis.setFileName(fileName);
        analysis.setExtractedCharCount(resumeContent.length());
        return analysis;
    }

    // ==================== Phase 5: AI Full Resume Generator ====================

    private static final Set<String> VALID_TEMPLATES = Set.of("PROFESSIONAL", "CLASSIC", "MODERN", "MINIMAL", "CREATIVE");
    private static final Set<String> VALID_JOB_TYPES = Set.of("FULL_TIME", "PART_TIME", "CONTRACT", "INTERNSHIP", "FREELANCE", "REMOTE");
    private static final Set<String> VALID_SKILL_LEVELS = Set.of("BEGINNER", "ELEMENTARY", "INTERMEDIATE", "ADVANCED", "EXPERT");
    private static final Set<String> VALID_LANG_LEVELS = Set.of("BASIC", "CONVERSATIONAL", "PROFESSIONAL", "FLUENT", "NATIVE");

    public GeneratedFullResumeResponse generateFullResume(GenerateFullResumeRequest req) {
        String skillsText = (req.getSkills() != null && !req.getSkills().isEmpty())
                ? String.join(", ", req.getSkills())
                : "Not provided (infer core relevant skills for the target role)";

        String prompt = """
                Build a complete, ATS-ready, industry-standard resume strictly from the candidate's provided details and requested resume style.

                Target Role: %s
                Resume Style / Type: %s
                Experience Level: %s
                Preferred Template: %s
                User Custom Instructions: %s

                Candidate Contact Info:
                - Full Name: %s
                - Email: %s
                - Phone: %s
                - City: %s
                - Country: %s
                - LinkedIn: %s
                - GitHub: %s
                - Portfolio: %s

                Candidate-Provided Sections:
                - Skills: %s
                - Education Details: %s
                - Work Experience / Internships: %s
                - Projects: %s
                - Certifications: %s
                - Languages: %s

                Instructions:
                1. Preserve all user-supplied contact details, names, degrees, companies, and project titles faithfully. Never invent fake employers if the candidate explicitly stated they are a fresher or gave specific experience.
                2. Expand raw project descriptions and work experience notes into crisp, metric-driven ATS bullet points starting with strong action verbs (use "\\n" between bullets).
                3. If the user gave skills, include all of them plus up to 3-4 closely complementary technical skills for the target role.
                4. Write a sharp 3-sentence professional summary tailored to the target role & resume type.
                5. Format ALL dates strictly as YYYY-MM-DD (e.g. "2023-06-01"). Omit URLs rather than inventing fake links unless valid http/https URLs were provided.

                Return valid JSON with this EXACT structure:
                {
                  "suggestedTitle": "Concise resume title (e.g. Backend Java Engineer - Alex Morgan)",
                  "recommendedTemplate": "PROFESSIONAL | CLASSIC | MODERN | MINIMAL | CREATIVE",
                  "personalInfo": {
                    "firstName": "",
                    "lastName": "",
                    "headline": "",
                    "email": "",
                    "phone": "",
                    "city": "",
                    "country": "",
                    "linkedinUrl": "",
                    "githubUrl": "",
                    "portfolioUrl": ""
                  },
                  "summary": "3-sentence tailored summary",
                  "workExperiences": [
                    {
                      "companyName": "",
                      "jobTitle": "",
                      "employmentType": "FULL_TIME | PART_TIME | CONTRACT | INTERNSHIP | FREELANCE | REMOTE",
                      "location": "",
                      "startDate": "2023-01-01",
                      "endDate": null,
                      "isCurrentJob": true,
                      "description": "• Bullet 1\\n• Bullet 2\\n• Bullet 3",
                      "technologies": ["Tech1", "Tech2"]
                    }
                  ],
                  "educations": [
                    {
                      "institutionName": "",
                      "degree": "",
                      "fieldOfStudy": "",
                      "grade": "",
                      "startDate": "2019-08-01",
                      "endDate": "2023-05-01",
                      "isCurrentlyStudying": false,
                      "description": ""
                    }
                  ],
                  "skills": [
                    {
                      "skillName": "",
                      "proficiencyLevel": "BEGINNER | ELEMENTARY | INTERMEDIATE | ADVANCED | EXPERT",
                      "yearsOfExperience": 2
                    }
                  ],
                  "projects": [
                    {
                      "title": "",
                      "description": "• Problem, architecture, and measurable outcome",
                      "technologies": ["Tech1", "Tech2"],
                      "projectUrl": null,
                      "sourceCodeUrl": null,
                      "isOngoing": false
                    }
                  ],
                  "certifications": [
                    {
                      "name": "",
                      "issuingOrganization": "",
                      "issueDate": "2024-01-01",
                      "credentialId": null,
                      "credentialUrl": null
                    }
                  ],
                  "languages": [
                    {
                      "languageName": "English",
                      "proficiency": "FLUENT | PROFESSIONAL | NATIVE | CONVERSATIONAL | BASIC"
                    }
                  ]
                }
                """.formatted(
                safe(req.getTargetRole(), "Software Engineer"),
                safe(req.getResumeType(), "ATS_CORPORATE"),
                safe(req.getExperienceLevel(), "Not specified"),
                safe(req.getTemplatePreference(), "PROFESSIONAL"),
                safe(req.getCustomInstructions(), "Create a clean, ATS-optimized resume."),
                safe(req.getFullName(), "Candidate"),
                safe(req.getEmail(), ""),
                safe(req.getPhone(), ""),
                safe(req.getCity(), ""),
                safe(req.getCountry(), ""),
                safe(req.getLinkedinUrl(), ""),
                safe(req.getGithubUrl(), ""),
                safe(req.getPortfolioUrl(), ""),
                skillsText,
                safe(req.getEducationDetails(), "Not provided"),
                safe(req.getExperienceDetails(), "None provided"),
                safe(req.getProjectDetails(), "Not provided"),
                safe(req.getCertificationDetails(), "None provided"),
                safe(req.getLanguageDetails(), "English (Fluent)")
        );

        GeneratedFullResumeResponse generated = geminiClient.generateJson(SYSTEM, prompt, GeneratedFullResumeResponse.class);
        sanitizeGeneratedResume(generated, req);
        return generated;
    }

    private void sanitizeGeneratedResume(GeneratedFullResumeResponse res, GenerateFullResumeRequest req) {
        if (res == null) return;
        String preferred = req.getTemplatePreference() != null ? req.getTemplatePreference().toUpperCase() : "";
        if (VALID_TEMPLATES.contains(preferred)) {
            res.setRecommendedTemplate(preferred);
        } else if (res.getRecommendedTemplate() == null || !VALID_TEMPLATES.contains(res.getRecommendedTemplate().toUpperCase())) {
            res.setRecommendedTemplate("PROFESSIONAL");
        } else {
            res.setRecommendedTemplate(res.getRecommendedTemplate().toUpperCase());
        }

        if (res.getPersonalInfo() == null) {
            res.setPersonalInfo(new GeneratedFullResumeResponse.PersonalInfoData());
        }
        var pi = res.getPersonalInfo();
        if (req.getEmail() != null && !req.getEmail().isBlank()) pi.setEmail(req.getEmail().trim());
        if (req.getPhone() != null && !req.getPhone().isBlank()) pi.setPhone(req.getPhone().trim());
        if (req.getCity() != null && !req.getCity().isBlank()) pi.setCity(req.getCity().trim());
        if (req.getCountry() != null && !req.getCountry().isBlank()) pi.setCountry(req.getCountry().trim());
        pi.setLinkedinUrl(cleanHttpUrl(req.getLinkedinUrl() != null && !req.getLinkedinUrl().isBlank() ? req.getLinkedinUrl() : pi.getLinkedinUrl()));
        pi.setGithubUrl(cleanHttpUrl(req.getGithubUrl() != null && !req.getGithubUrl().isBlank() ? req.getGithubUrl() : pi.getGithubUrl()));
        pi.setPortfolioUrl(cleanHttpUrl(req.getPortfolioUrl() != null && !req.getPortfolioUrl().isBlank() ? req.getPortfolioUrl() : pi.getPortfolioUrl()));

        if (res.getWorkExperiences() != null) {
            res.getWorkExperiences().removeIf(w -> w == null || isBlank(w.getCompanyName()) || isBlank(w.getJobTitle()));
            for (var w : res.getWorkExperiences()) {
                if (w.getEmploymentType() == null || !VALID_JOB_TYPES.contains(w.getEmploymentType().toUpperCase())) {
                    w.setEmploymentType("FULL_TIME");
                } else {
                    w.setEmploymentType(w.getEmploymentType().toUpperCase());
                }
                w.setStartDate(normalizeDate(w.getStartDate(), "2023-01-01"));
                w.setEndDate(Boolean.TRUE.equals(w.getIsCurrentJob()) ? null : normalizeDate(w.getEndDate(), null));
                if (w.getTechnologies() == null) w.setTechnologies(List.of());
            }
        }

        if (res.getEducations() != null) {
            res.getEducations().removeIf(e -> e == null || isBlank(e.getInstitutionName()) || isBlank(e.getDegree()));
            for (var e : res.getEducations()) {
                e.setStartDate(normalizeDate(e.getStartDate(), "2020-08-01"));
                e.setEndDate(Boolean.TRUE.equals(e.getIsCurrentlyStudying()) ? null : normalizeDate(e.getEndDate(), "2024-05-01"));
            }
        }

        if (res.getSkills() != null) {
            res.getSkills().removeIf(s -> s == null || isBlank(s.getSkillName()));
            for (var s : res.getSkills()) {
                if (s.getProficiencyLevel() == null || !VALID_SKILL_LEVELS.contains(s.getProficiencyLevel().toUpperCase())) {
                    s.setProficiencyLevel("INTERMEDIATE");
                } else {
                    s.setProficiencyLevel(s.getProficiencyLevel().toUpperCase());
                }
            }
        }

        if (res.getProjects() != null) {
            res.getProjects().removeIf(p -> p == null || isBlank(p.getTitle()));
            for (var p : res.getProjects()) {
                p.setProjectUrl(cleanHttpUrl(p.getProjectUrl()));
                p.setSourceCodeUrl(cleanHttpUrl(p.getSourceCodeUrl()));
                if (p.getTechnologies() == null) p.setTechnologies(List.of());
            }
        }

        if (res.getCertifications() != null) {
            res.getCertifications().removeIf(c -> c == null || isBlank(c.getName()) || isBlank(c.getIssuingOrganization()));
            for (var c : res.getCertifications()) {
                c.setIssueDate(normalizeDate(c.getIssueDate(), LocalDate.now().toString()));
                c.setCredentialUrl(cleanHttpUrl(c.getCredentialUrl()));
            }
        }

        if (res.getLanguages() != null) {
            res.getLanguages().removeIf(l -> l == null || isBlank(l.getLanguageName()));
            for (var l : res.getLanguages()) {
                if (l.getProficiency() == null || !VALID_LANG_LEVELS.contains(l.getProficiency().toUpperCase())) {
                    l.setProficiency("PROFESSIONAL");
                } else {
                    l.setProficiency(l.getProficiency().toUpperCase());
                }
            }
        }
    }

    private String safe(String val, String fallback) {
        return (val != null && !val.isBlank()) ? val.trim() : fallback;
    }

    private boolean isBlank(String val) {
        return val == null || val.isBlank();
    }

    private String cleanHttpUrl(String url) {
        if (url == null || url.isBlank()) return null;
        String trimmed = url.trim();
        return (trimmed.startsWith("http://") || trimmed.startsWith("https://")) ? trimmed : null;
    }

    private String normalizeDate(String raw, String fallback) {
        if (raw == null || raw.isBlank()) return fallback;
        String s = raw.trim();
        if (s.matches("^\\d{4}-\\d{2}-\\d{2}$")) return s;
        if (s.matches("^\\d{4}-\\d{2}$")) return s + "-01";
        if (s.matches("^\\d{4}$")) return s + "-01-01";
        return fallback;
    }
}
