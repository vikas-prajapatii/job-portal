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
        String requiredSkills = req.getRequiredSkills() != null
                ? String.join(", ", req.getRequiredSkills()) : "Not specified";
        String candidateSkills = req.getCandidateSkills() != null
                ? String.join(", ", req.getCandidateSkills()) : "Not specified";
        String candidateExp = req.getCandidateExperience() != null
                ? String.join("; ", req.getCandidateExperience()) : "Not provided";
        String candidateEdu = req.getCandidateEducation() != null && !req.getCandidateEducation().isEmpty()
                ? String.join("; ", req.getCandidateEducation()) : "Not provided";

        String prompt = """
                Score this job application based on how well the candidate matches the requirements.

                Job Requirements:
                - Title: %s
                - Experience Level Required: %s
                - Required Skills: %s
                - Key Responsibilities: %s

                Candidate Profile:
                - Professional Summary: %s
                - Skills: %s
                - Work Experience: %s
                - Education: %s

                Respond with ONLY this JSON (no explanation, no markdown):
                {
                  "score": 85,
                  "skillsMatchScore": 90,
                  "experienceMatchScore": 80,
                  "educationMatchScore": 75,
                  "matchedSkills": ["skill1", "skill2"],
                  "missingSkills": ["skill3"],
                  "strengths": ["strength1", "strength2"],
                  "concerns": ["concern1"],
                  "summary": "2-3 sentence honest assessment of this candidate's fit"
                }

                Score scale: 0-100 where 100 is a perfect match.
                skillsMatchScore: how well candidate skills match required skills (0-100).
                experienceMatchScore: how well candidate experience matches required level (0-100).
                educationMatchScore: how well candidate education fits the role — use the actual education provided, not a guess (0-100).
                score: overall weighted match considering all factors. Be objective and fair.
                """.formatted(
                req.getJobTitle() != null ? req.getJobTitle() : "Not specified",
                req.getExperienceLevel() != null ? req.getExperienceLevel() : "Not specified",
                requiredSkills,
                req.getResponsibilities() != null ? req.getResponsibilities() : "Not provided",
                req.getCandidateSummary() != null ? req.getCandidateSummary() : "Not provided",
                candidateSkills, candidateExp, candidateEdu
        );

        return geminiClient.generateJson(SYSTEM, prompt, ScreeningScoreResponse.class);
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
