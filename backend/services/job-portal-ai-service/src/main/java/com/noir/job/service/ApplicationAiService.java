package com.noir.job.service;

import com.noir.job.client.GeminiClient;
import com.noir.job.dto.request.BulkScreeningRequest;
import com.noir.job.dto.request.CandidateScreeningInput;
import com.noir.job.dto.request.CoverLetterRequest;
import com.noir.job.dto.request.InterviewQuestionsRequest;
import com.noir.job.dto.request.ScreeningScoreRequest;
import com.noir.job.dto.request.SkillsGapRequest;
import com.noir.job.dto.response.AiTextResponse;
import com.noir.job.dto.response.BulkScreeningResponse;
import com.noir.job.dto.response.InterviewQuestionsResponse;
import com.noir.job.dto.response.ScreeningScoreResponse;
import com.noir.job.dto.response.SkillsGapResponse;
import com.noir.job.exception.ResumeAnalysisException;
import com.noir.job.util.ResumeTextExtractor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

@Slf4j
@Service
@RequiredArgsConstructor
public class ApplicationAiService {

    private final GeminiClient geminiClient;

    private static final String SYSTEM = """
            You are a senior technical recruiter and career coach with 15+ years of experience in the Indian tech industry.
            You specialize in candidate evaluation, cover letter writing, skills gap analysis, and career development.
            Always provide objective, fair, and actionable assessments based only on the information provided.
            When asked for JSON, respond ONLY with valid JSON — no explanation, no markdown fences.
            """;


    public AiTextResponse generateCoverLetter(CoverLetterRequest req) {
        String skills = req.getCandidateSkills() != null
                ? String.join(", ", req.getCandidateSkills())
                : "Not provided";
        String experience = req.getCandidateExperience() != null
                ? String.join("; ", req.getCandidateExperience())
                : "Not provided";

        String prompt = """
                Write a compelling, personalized cover letter.

                Position: %s
                Job Description: %s
                Target Company: %s

                Candidate Profile:
                - Name: %s
                - Professional Summary: %s
                - Key Skills: %s
                - Relevant Experience: %s

                Write a 3-paragraph cover letter:
                Paragraph 1 (Opening): Express specific enthusiasm for this exact role and company. Mention 1 specific thing about the role that excites you.
                Paragraph 2 (Body): Connect 2-3 of the candidate's strongest experiences/skills directly to the job requirements. Be specific with examples.
                Paragraph 3 (Closing): Confident call to action. Express eagerness to discuss further.

                Rules:
                - Write as the candidate (first person)
                - Be specific — avoid generic statements
                - Maximum 300 words
                - Professional but warm tone
                - Do NOT use placeholders like [Company Name] — use the actual company name or say "your team"
                - Do NOT include subject line or date
                """.formatted(
                req.getJobTitle(),
                req.getJobDescription() != null ? req.getJobDescription() : "Not provided",
                req.getTargetCompanyName() != null ? req.getTargetCompanyName() : "your organization",
                req.getCandidateName(),
                req.getCandidateSummary() != null ? req.getCandidateSummary() : "Experienced professional",
                skills, experience
        );

        return AiTextResponse.builder()
                .content(geminiClient.generateText(SYSTEM, prompt))
                .build();
    }


    public ScreeningScoreResponse scoreCandidate(ScreeningScoreRequest req) {
        String requiredSkills = req.getRequiredSkills() != null && !req.getRequiredSkills().isEmpty()
                ? String.join(", ", req.getRequiredSkills()) : "Not specified";
        String candidateSkills = req.getCandidateSkills() != null && !req.getCandidateSkills().isEmpty()
                ? String.join(", ", req.getCandidateSkills()) : "See full resume content and projects below";
        String candidateExp = req.getCandidateExperience() != null && !req.getCandidateExperience().isEmpty()
                ? String.join("; ", req.getCandidateExperience()) : "Not specified (check projects and full resume content)";
        String candidateEdu = req.getCandidateEducation() != null && !req.getCandidateEducation().isEmpty()
                ? String.join("; ", req.getCandidateEducation()) : "See full resume content";
        String candidateProjects = req.getCandidateProjects() != null && !req.getCandidateProjects().isEmpty()
                ? String.join("\n  - ", req.getCandidateProjects()) : "See full resume content";
        String candidateCerts = req.getCandidateCertifications() != null && !req.getCandidateCertifications().isEmpty()
                ? String.join("; ", req.getCandidateCertifications()) : "None listed";
        String jobDescription = req.getJobDescription() != null && !req.getJobDescription().isBlank()
                ? truncate(req.getJobDescription(), 4000) : "Not provided";
        String jobRequirements = req.getJobRequirements() != null && !req.getJobRequirements().isBlank()
                ? truncate(req.getJobRequirements(), 2500) : "Not provided";
        String resumeContent = req.getResumeContent() != null && !req.getResumeContent().isBlank()
                ? truncate(req.getResumeContent(), 12000) : "Not provided";
        String jobType = req.getJobType() != null && !req.getJobType().isBlank()
                ? req.getJobType().trim() : "Not specified";
        String experienceLevel = req.getExperienceLevel() != null && !req.getExperienceLevel().isBlank()
                ? req.getExperienceLevel().trim() : "Not specified";

        String prompt = """
                Score this job application objectively based on how well the candidate matches the requirements.

                Job Requirements:
                - Title: %s
                - Job Type (AUTHORITATIVE): %s
                - Experience Level Required (AUTHORITATIVE): %s
                - Required Skills: %s
                - Key Responsibilities: %s
                - Stated Requirements: %s
                - Job Description:
                %s

                Candidate Profile:
                - Professional Summary: %s
                - Listed Skills: %s
                - Work Experience: %s
                - Projects:
                  - %s
                - Certifications: %s
                - Education: %s
                - Full Resume Text (uploaded PDF/document or compiled profile):
                %s

                Respond with ONLY this JSON (no explanation, no markdown):
                {
                  "score": 85,
                  "skillsMatchScore": 90,
                  "experienceMatchScore": 80,
                  "educationMatchScore": 85,
                  "matchedSkills": ["skill1", "skill2"],
                  "missingSkills": ["skill3"],
                  "strengths": ["strength1", "strength2"],
                  "concerns": ["concern1"],
                  "selectionDecision": "SELECTED | NEEDS_REVIEW | NOT_SELECTED",
                  "decisionReason": "Clear 2-4 sentence explanation explicitly stating WHY this resume was selected (citing concrete matching skills, projects, and experience) OR WHY this resume was NOT selected (citing the exact missing skills, experience gaps, or role mismatches).",
                  "summary": "2-3 sentence honest executive summary of this candidate's fit"
                }

                CRITICAL SENIORITY & SCORING RULES (0-100):
                - AUTHORITATIVE SENIORITY: Always obey `Job Type` and `Experience Level Required` ABOVE any conflicting or boilerplate seniority wording inside `Job Description` (for example, if Job Type is INTERNSHIP or Experience Level is ENTRY_LEVEL/JUNIOR, treat the role strictly as an Internship / Entry-Level / Junior opening even if generic job description text mentions "Senior" or "4-8 years").
                - INTERNSHIP / ENTRY_LEVEL / JUNIOR EVALUATION: When Job Type is INTERNSHIP or Experience Level is ENTRY_LEVEL or JUNIOR, do NOT expect multi-year corporate work experience and do NOT penalize college students, undergraduates, or freshers for graduating in the future or lacking full-time job experience. Evaluate their hands-on technical projects, microservices/applications built, internships, coding practice, and coursework directly as practical experience.
                - ALWAYS examine Listed Skills, Projects, Work Experience, AND Full Resume Text together. Many resumes (especially uploaded PDFs) contain all skills, projects, and education inside Full Resume Text rather than Listed Skills.
                - skillsMatchScore: evaluate how well skills found anywhere in the candidate's resume/projects/skills match Required Skills (count equivalent technologies, e.g., Spring/Spring Boot, Kafka/Apache Kafka, PostgreSQL/SQL).
                - experienceMatchScore: evaluate BOTH formal work experience AND hands-on technical projects, microservices/systems built, internships, and problem-solving track record described in Projects or Full Resume Text calibrated to the authoritative `Job Type` & `Experience Level Required`.
                - educationMatchScore: evaluate actual degree/education found in Education or Full Resume Text.
                - selectionDecision: "SELECTED" when score >= 75 (strong skill + project/experience alignment for this level), "NEEDS_REVIEW" when score is 50-74 (partial alignment with reviewable gaps), "NOT_SELECTED" when score < 50 (major required skills/domain missing).
                - decisionReason: MUST directly explain why the resume was selected or not selected for THIS authoritative Job Type and Experience Level, referencing specific skills and project/work evidence from the resume.
                - score: overall weighted match calibrated fairly against the authoritative Job Type and Experience Level.
                """.formatted(
                req.getJobTitle() != null ? req.getJobTitle() : "Not specified",
                jobType,
                experienceLevel,
                requiredSkills,
                req.getResponsibilities() != null ? req.getResponsibilities() : "Not provided",
                jobRequirements,
                jobDescription,
                req.getCandidateSummary() != null ? req.getCandidateSummary() : "See full resume content",
                candidateSkills,
                candidateExp,
                candidateProjects,
                candidateCerts,
                candidateEdu,
                resumeContent
        );

        return geminiClient.generateJson(SYSTEM, prompt, ScreeningScoreResponse.class);
    }

    public ScreeningScoreResponse scoreCandidateFromFile(
            MultipartFile file,
            String jobTitle,
            String jobType,
            String experienceLevel,
            String jobDescription,
            List<String> requiredSkills,
            String responsibilities) {
        String extractedText = ResumeTextExtractor.extract(file);
        ScreeningScoreRequest req = new ScreeningScoreRequest();
        req.setJobTitle(jobTitle);
        req.setJobType(jobType);
        req.setExperienceLevel(experienceLevel);
        req.setJobDescription(jobDescription);
        req.setRequiredSkills(requiredSkills);
        req.setResponsibilities(responsibilities);
        req.setResumeContent(extractedText);
        return scoreCandidate(req);
    }


    public SkillsGapResponse analyzeSkillsGapFromFile(
            MultipartFile file,
            String jobTitle,
            String experienceLevel,
            String jobDescription,
            List<String> candidateSkills,
            List<String> requiredSkills) {
        String extractedText = ResumeTextExtractor.extract(file);
        SkillsGapRequest req = new SkillsGapRequest();
        req.setJobTitle(jobTitle);
        req.setExperienceLevel(experienceLevel);
        req.setJobDescription(jobDescription);
        req.setResumeContent(extractedText);
        req.setCandidateSkills(candidateSkills);
        req.setRequiredSkills(requiredSkills);
        return analyzeSkillsGap(req);
    }

    public SkillsGapResponse analyzeSkillsGap(SkillsGapRequest req) {
        boolean hasSkills = req.getCandidateSkills() != null
                && req.getCandidateSkills().stream().anyMatch(s -> s != null && !s.isBlank());
        boolean hasResume = req.getResumeContent() != null && !req.getResumeContent().isBlank();
        if (!hasSkills && !hasResume) {
            throw new ResumeAnalysisException(
                    "Please enter at least one skill or upload/select a resume to analyze");
        }

        String candidateSkills = hasSkills
                ? req.getCandidateSkills().stream()
                        .filter(s -> s != null && !s.isBlank())
                        .map(String::trim)
                        .collect(Collectors.joining(", "))
                : "Infer directly from the resume content below";

        String requiredSkills = (req.getRequiredSkills() != null
                && req.getRequiredSkills().stream().anyMatch(s -> s != null && !s.isBlank()))
                ? req.getRequiredSkills().stream()
                        .filter(s -> s != null && !s.isBlank())
                        .map(String::trim)
                        .collect(Collectors.joining(", "))
                : "Infer current industry-standard required skills for this role";

        String experienceLevel = (req.getExperienceLevel() != null && !req.getExperienceLevel().isBlank())
                ? req.getExperienceLevel().trim()
                : "Not specified";

        String jobDescription = (req.getJobDescription() != null && !req.getJobDescription().isBlank())
                ? truncate(req.getJobDescription().trim(), 6000)
                : "Not provided";

        String resumeContent = hasResume
                ? truncate(req.getResumeContent().trim(), 12000)
                : "Not provided";

        String prompt = """
                Perform an industry-grade technical and role-readiness skills gap analysis.

                Target Role: %s
                Target Experience Level: %s
                Target Job Description:
                %s

                Explicitly Required Skills: %s
                Candidate's Listed Skills: %s
                Candidate Resume Content:
                %s

                Return JSON with this exact structure:
                {
                  "readinessScore": 72,
                  "extractedCandidateSkills": ["skills detected from candidate profile/resume"],
                  "targetRoleSkills": ["core industry skills required for the target role"],
                  "matchedSkills": ["required skills the candidate clearly possesses"],
                  "missingSkills": ["required skills the candidate completely lacks"],
                  "partialMatch": ["related or adjacent skills the candidate has that can bridge to required skills"],
                  "prioritySkillsToLearn": ["top 3-5 missing skills ordered by career impact"],
                  "learningRecommendations": [
                    {
                      "skill": "skill name",
                      "priority": "HIGH | MEDIUM | LOW",
                      "estimatedTime": "e.g. 2-3 weeks",
                      "why": "why this skill is critical for the target role",
                      "howToLearn": "concrete learning path, official docs, or hands-on practice step"
                    }
                  ],
                  "projectIdeas": [
                    "Concrete portfolio project idea combining the candidate's current strengths with missing skills"
                  ],
                  "overallReadiness": "Ready | Partially Ready | Needs Development",
                  "summary": "2-3 sentence objective executive summary of role readiness and fastest path to close the gap"
                }

                Rules:
                - readinessScore: integer 0-100 calibrated against the target role and experience level
                - Be specific to the actual candidate skills/resume and target role
                - If Explicitly Required Skills was inferred, populate targetRoleSkills with realistic industry requirements for that role
                - Provide 3-5 learningRecommendations ordered from HIGH to LOW priority, and 2-3 practical projectIdeas
                """.formatted(
                req.getJobTitle().trim(),
                experienceLevel,
                jobDescription,
                requiredSkills,
                candidateSkills,
                resumeContent
        );

        return geminiClient.generateJson(SYSTEM, prompt, SkillsGapResponse.class);
    }

    private String truncate(String text, int maxLen) {
        return text.length() > maxLen ? text.substring(0, maxLen) : text;
    }


    public AiTextResponse summarizeApplicationNotes(List<String> notes) {
        String allNotes = String.join("\n---\n", notes);
        String prompt = """
                Summarize these recruiter notes about a job candidate into a concise TL;DR.

                Recruiter Notes:
                %s

                Write a 3-5 sentence summary covering:
                1. Overall impression of the candidate
                2. Key strengths mentioned
                3. Any concerns or points to verify
                4. Recommended next step (if mentioned)

                Keep it factual, based only on what's in the notes.
                """.formatted(allNotes);

        return AiTextResponse.builder()
                .content(geminiClient.generateText(SYSTEM, prompt))
                .build();
    }
}
