package com.noir.job.service;

import com.noir.job.client.GeminiClient;
import com.noir.job.dto.request.HiringInsightsRequest;
import com.noir.job.dto.request.JobDescriptionRequest;
import com.noir.job.dto.request.JobMatchRequest;
import com.noir.job.dto.request.JobRecommendationsRequest;
import com.noir.job.dto.request.SalaryRangeRequest;
import com.noir.job.dto.response.AiTextResponse;
import com.noir.job.dto.response.HiringInsightsResponse;
import com.noir.job.dto.response.JobMatchResponse;
import com.noir.job.dto.response.JobRecommendationsResponse;
import com.noir.job.dto.response.SalaryRangeResponse;
import com.noir.job.exception.ResumeAnalysisException;
import com.noir.job.util.ResumeTextExtractor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class JobAiService {

    private final GeminiClient geminiClient;

    private static final String SYSTEM = """
            You are a senior HR professional and technical recruiter with deep knowledge of the Indian job market (2025-2026).
            You specialize in writing job descriptions, compensation benchmarking, and talent acquisition.
            Always write in a professional, engaging, inclusive, and bias-free tone.
            When asked for JSON, respond ONLY with valid JSON — no explanation, no markdown fences.
            """;

    // ==================== Phase 1: Job Description Generator ====================

    public AiTextResponse generateJobDescription(JobDescriptionRequest req) {
        String skills = req.getSkills() != null ? String.join(", ", req.getSkills()) : "Not specified";
        String experienceLevel = req.getExperienceLevel() != null ? req.getExperienceLevel() : "Not specified";
        String jobType = req.getJobType() != null ? req.getJobType() : "Not specified";
        String seniorityRule = seniorityGuidance(jobType, experienceLevel);

        String prompt = """
                Write a comprehensive, engaging, and inclusive job description.

                Job Details:
                - Title: %s
                - Required Skills: %s
                - Experience Level: %s
                - Job Type: %s
                - Work Mode: %s
                - Category: %s
                - Additional Context: %s

                Seniority Alignment Rule (STRICT):
                %s

                Format the response in clean markdown with EXACTLY these sections:
                ## About the Role
                [2-3 compelling sentences describing the role and its impact, strictly matching the Experience Level and Job Type above]

                ## Key Responsibilities
                - [6 specific, action-oriented bullet points matched to this seniority level]

                ## Requirements
                - [5-6 must-have qualifications and skills realistic for this exact Experience Level and Job Type]

                ## Nice to Have
                - [3-4 bonus qualifications]

                ## What We Offer
                - [4-5 benefits and perks]

                Do NOT include placeholder company names.
                """.formatted(
                req.getTitle(), skills,
                experienceLevel,
                jobType,
                req.getWorkMode() != null ? req.getWorkMode() : "Not specified",
                req.getCategory() != null ? req.getCategory() : "Not specified",
                req.getAdditionalContext() != null ? req.getAdditionalContext() : "None",
                seniorityRule
        );

        return AiTextResponse.builder()
                .content(geminiClient.generateText(SYSTEM, prompt))
                .build();
    }

    // ==================== Phase 1: Job Requirements Auto-fill ====================

    public AiTextResponse generateJobRequirements(String title, String category,
                                                  String experienceLevel, String jobType) {
        String exp = experienceLevel != null ? experienceLevel : "Not specified";
        String type = jobType != null ? jobType : "Not specified";
        String prompt = """
                Generate professional job requirements and responsibilities for this role.

                Job Title: %s
                Category: %s
                Job Type: %s
                Experience Level: %s

                Seniority Alignment Rule (STRICT):
                %s

                Format in markdown:
                ## Responsibilities
                - [5 specific bullet points]

                ## Requirements
                - [5 specific bullet points]

                Keep it concise and ATS-friendly.
                """.formatted(title, category != null ? category : "General", type, exp,
                seniorityGuidance(type, exp));

        return AiTextResponse.builder()
                .content(geminiClient.generateText(SYSTEM, prompt))
                .build();
    }

    // ==================== Phase 1: Salary Range Suggestion ====================

    public SalaryRangeResponse suggestSalaryRange(SalaryRangeRequest req) {
        String skills = req.getSkills() != null ? String.join(", ", req.getSkills()) : "Not specified";
        String prompt = """
                Provide a realistic and competitive salary range for this role.

                Role Details:
                - Job Title: %s
                - Required Skills: %s
                - Experience Level: %s
                - Job Type: %s
                - Location: %s

                {
                  "minSalary": 600000,
                  "maxSalary": 1200000,
                  "currency": "INR",
                  "period": "YEARLY",
                  "marketInsight": "Brief 1-2 sentence insight about this role's compensation trend in the current Indian market"
                }

                minSalary and maxSalary must be numbers (not strings). Use realistic current Indian market rates.
                """.formatted(
                req.getTitle(), skills,
                req.getExperienceLevel() != null ? req.getExperienceLevel() : "MID",
                req.getJobType() != null ? req.getJobType() : "FULL_TIME",
                req.getLocation() != null ? req.getLocation() : "India"
        );

        return geminiClient.generateJson(SYSTEM, prompt, SalaryRangeResponse.class);
    }

    // ==================== Responsibilities Auto-fill ====================

    public AiTextResponse generateJobResponsibilities(String title, String category,
                                                       String experienceLevel, String jobType) {
        String exp = experienceLevel != null ? experienceLevel : "Not specified";
        String type = jobType != null ? jobType : "Not specified";
        String prompt = """
                Generate 6 specific, action-oriented job responsibilities for this role.

                Job Title: %s
                Category: %s
                Job Type: %s
                Experience Level: %s

                Seniority Alignment Rule (STRICT):
                %s

                Return ONLY a plain bullet list (no headings, no markdown headers):
                - [responsibility 1]
                - [responsibility 2]
                ...

                Keep each bullet concise (under 15 words), start with a strong action verb.
                """.formatted(title, category != null ? category : "General", type, exp,
                seniorityGuidance(type, exp));

        return AiTextResponse.builder()
                .content(geminiClient.generateText(SYSTEM, prompt))
                .build();
    }

    private static String seniorityGuidance(String jobType, String experienceLevel) {
        String combined = (jobType + " " + experienceLevel).toUpperCase();
        if (combined.contains("INTERN") || combined.contains("ENTRY")) {
            return "This is an INTERNSHIP / ENTRY-LEVEL role for students, freshers, or early-career candidates. Do NOT write 'Senior', 'Lead', 'Principal', or require multi-year industry experience. Emphasize fundamentals, learning, projects, and mentored development.";
        }
        if (combined.contains("JUNIOR")) {
            return "This is a JUNIOR role (0-2 years of experience). Do NOT ask for Senior/Staff-level architecture leadership or 5+ years of experience.";
        }
        return "Match the exact stated Job Type and Experience Level (do NOT escalate the role to Senior/Lead unless explicitly stated in Title or Experience Level).";
    }

    // ==================== Benefits Auto-fill ====================

    public AiTextResponse generateJobBenefits(String title, String category, String jobType) {
        String prompt = """
                Generate 6 competitive, attractive job benefits for this role.

                Job Title: %s
                Category: %s
                Job Type: %s

                Return ONLY a plain bullet list (no headings, no markdown headers):
                - [benefit 1]
                - [benefit 2]
                ...

                Include a mix of: compensation perks, health/wellness, growth, flexibility, and culture benefits.
                Keep each bullet concise and specific.
                """.formatted(title, category != null ? category : "General", jobType != null ? jobType : "Full-time");

        return AiTextResponse.builder()
                .content(geminiClient.generateText(SYSTEM, prompt))
                .build();
    }

    // ==================== Phase 3: Skills Recommendation for Job ====================

    public AiTextResponse recommendSkillsForJob(String jobTitle, String description) {
        String prompt = """
                Recommend the most relevant skills for this job posting.

                Job Title: %s
                Description: %s

                List 8-10 specific, relevant skills that candidates should have.
                Return a comma-separated list of skill names only.
                Example: Java, Spring Boot, PostgreSQL, Docker, REST APIs, Microservices
                """.formatted(jobTitle, description != null ? description : "");

        return AiTextResponse.builder()
                .content(geminiClient.generateText(SYSTEM, prompt))
                .build();
    }

    // ==================== Tags Recommendation for Job ====================

    public AiTextResponse recommendTagsForJob(String title, String description) {
        String prompt = """
                Recommend 8-10 relevant tags/keywords for this job posting that improve discoverability.

                Job Title: %s
                Description: %s

                Return ONLY a comma-separated list of short tag names (1-3 words each).
                Example: React, Frontend, JavaScript, Remote, Startup, Full Stack, Web Development
                """.formatted(title, description != null ? description : "");

        return AiTextResponse.builder()
                .content(geminiClient.generateText(SYSTEM, prompt))
                .build();
    }

    // ==================== Single Job Match Scorer ====================

    public JobMatchResponse scoreJobMatch(JobMatchRequest req) {
        String candidateSkills = joinOrDefault(req.getCandidateSkills(), "Not provided");
        String jobSkills = joinOrDefault(req.getJobSkills(), "Not specified");
        String workModes = joinOrDefault(req.getPreferredWorkModes(), "Any");
        String jobTypes = joinOrDefault(req.getPreferredJobTypes(), "Any");
        String industries = joinOrDefault(req.getPreferredIndustries(), "Any");

        String prompt = """
                Evaluate how well this candidate matches the given job posting.

                Candidate Preferences & Profile:
                - Skills: %s
                - Experience Level: %s
                - Preferred Work Modes: %s
                - Preferred Job Types: %s
                - Preferred Industries: %s
                - Minimum Expected Salary: %s

                Job Details:
                - Title: %s
                - Required Skills: %s
                - Experience Level: %s
                - Work Mode: %s
                - Job Type: %s
                - Industry: %s
                - Salary Range: %s - %s %s

                Return JSON with this exact structure:
                {
                  "matchScore": 82,
                  "matchedCriteria": ["criterion 1", "criterion 2"],
                  "unmatchedCriteria": ["gap 1"],
                  "recommendation": "Strong Match | Good Match | Stretch Role | Low Match",
                  "summary": "2-sentence objective fit assessment"
                }
                """.formatted(
                candidateSkills,
                orDefault(req.getCandidateExperienceLevel(), "Not specified"),
                workModes, jobTypes, industries,
                req.getMinSalary() != null ? req.getMinSalary().toString() : "Not specified",
                orDefault(req.getJobTitle(), "Not specified"),
                jobSkills,
                orDefault(req.getJobExperienceLevel(), "Not specified"),
                orDefault(req.getWorkMode(), "Not specified"),
                orDefault(req.getJobType(), "Not specified"),
                orDefault(req.getIndustry(), "Not specified"),
                req.getSalaryMin() != null ? req.getSalaryMin().toString() : "?",
                req.getSalaryMax() != null ? req.getSalaryMax().toString() : "?",
                orDefault(req.getCurrency(), "")
        );

        return geminiClient.generateJson(SYSTEM, prompt, JobMatchResponse.class);
    }

    // ==================== Batch Job Match Recommendations ====================

    public JobRecommendationsResponse recommendJobsFromFile(
            MultipartFile file,
            JobRecommendationsRequest metadata) {
        String extractedText = ResumeTextExtractor.extract(file);
        metadata.setResumeContent(extractedText);
        return recommendJobs(metadata);
    }

    public JobRecommendationsResponse recommendJobs(JobRecommendationsRequest req) {
        boolean hasSkills = req.getCandidateSkills() != null
                && req.getCandidateSkills().stream().anyMatch(s -> s != null && !s.isBlank());
        boolean hasResume = req.getResumeContent() != null && !req.getResumeContent().isBlank();
        if (!hasSkills && !hasResume) {
            throw new ResumeAnalysisException(
                    "Please upload/select a resume or enter your skills to get job recommendations");
        }
        if (req.getJobs() == null || req.getJobs().isEmpty()) {
            throw new ResumeAnalysisException("No open jobs are available to match against");
        }

        List<JobRecommendationsRequest.JobSummaryInput> candidatePool = req.getJobs().stream()
                .limit(15)
                .toList();

        String jobsBlock = candidatePool.stream()
                .map(this::formatJobForPrompt)
                .collect(Collectors.joining("\n\n"));

        String resumeSnippet = hasResume ? truncate(req.getResumeContent().trim(), 10_000) : "Not provided";

        String prompt = """
                You are an AI job-matching and talent recommendation engine.
                Analyze the candidate's resume, skills, and preferences, then score and rank ALL listed open jobs.

                Candidate Profile & Preferences:
                - Listed Skills: %s
                - Experience Level: %s
                - Preferred Work Modes: %s
                - Preferred Job Types: %s
                - Preferred Location: %s
                - Minimum Expected Salary: %s
                - Resume Content:
                %s

                Open Job Listings to Rank:
                %s

                Return JSON with this exact structure:
                {
                  "candidateProfileSummary": "2-sentence summary of the candidate's core strengths and seniority",
                  "detectedSkills": ["skill1", "skill2"],
                  "recommendedRoles": [
                    { "roleTitle": "Ideal Job Title", "fitLevel": "HIGH | MEDIUM | LOW", "reason": "1-sentence reason" }
                  ],
                  "rankedJobs": [
                    {
                      "jobId": 5,
                      "jobTitle": "exact job title",
                      "matchScore": 86,
                      "recommendationTier": "STRONG_MATCH | GOOD_MATCH | STRETCH_ROLE | LOW_MATCH",
                      "matchedSkills": ["matched1", "matched2"],
                      "missingSkills": ["missing1"],
                      "matchedCriteria": ["Remote work mode matches preference", "Tech stack aligns"],
                      "unmatchedCriteria": ["Requires Kubernetes experience"],
                      "whyItFits": "1-2 specific sentences explaining why this role fits or what gap exists"
                    }
                  ]
                }

                Rules:
                - Evaluate and include EVERY job from the Open Job Listings above in rankedJobs using its exact numeric jobId
                - Sort rankedJobs by matchScore descending (0-100)
                - recommendationTier must be: STRONG_MATCH (score >= 75), GOOD_MATCH (55-74), STRETCH_ROLE (35-54), LOW_MATCH (< 35)
                - Provide 3-4 recommendedRoles tailored to the candidate
                """.formatted(
                joinOrDefault(req.getCandidateSkills(), "Infer from resume"),
                orDefault(req.getCandidateExperienceLevel(), "Infer from resume"),
                joinOrDefault(req.getPreferredWorkModes(), "Any"),
                joinOrDefault(req.getPreferredJobTypes(), "Any"),
                orDefault(req.getPreferredLocation(), "Any"),
                req.getMinSalary() != null ? req.getMinSalary().toString() : "Not specified",
                resumeSnippet,
                jobsBlock
        );

        JobRecommendationsResponse response =
                geminiClient.generateJson(SYSTEM, prompt, JobRecommendationsResponse.class);
        if (response.getRankedJobs() != null) {
            response.setRankedJobs(response.getRankedJobs().stream()
                    .sorted(Comparator.comparingInt(JobRecommendationsResponse.MatchedJob::getMatchScore).reversed())
                    .toList());
        }
        return response;
    }

    private String formatJobForPrompt(JobRecommendationsRequest.JobSummaryInput job) {
        String skills = joinOrDefault(job.getSkills(), "Not specified");
        String salary = (job.getMinSalary() != null || job.getMaxSalary() != null)
                ? "%s - %s %s".formatted(
                        job.getMinSalary() != null ? job.getMinSalary() : "?",
                        job.getMaxSalary() != null ? job.getMaxSalary() : "?",
                        orDefault(job.getCurrency(), ""))
                : "Not disclosed";
        String desc = job.getDescription() != null ? truncate(job.getDescription().trim(), 250) : "Not provided";
        return """
                [Job ID: %s]
                Title: %s | Company: %s | Location: %s
                WorkMode: %s | Type: %s | Experience: %s | Salary: %s
                Required Skills: %s
                Description Snippet: %s
                """.formatted(
                job.getId(),
                orDefault(job.getTitle(), "Untitled"),
                orDefault(job.getCompanyName(), "Unknown"),
                orDefault(job.getLocation(), "Not specified"),
                orDefault(job.getWorkMode(), "Any"),
                orDefault(job.getJobType(), "Any"),
                orDefault(job.getExperienceLevel(), "Any"),
                salary,
                skills,
                desc
        );
    }

    private String joinOrDefault(List<String> items, String fallback) {
        if (items == null) return fallback;
        String joined = items.stream()
                .filter(s -> s != null && !s.isBlank())
                .map(String::trim)
                .collect(Collectors.joining(", "));
        return joined.isEmpty() ? fallback : joined;
    }

    private String orDefault(String val, String fallback) {
        return (val != null && !val.isBlank()) ? val.trim() : fallback;
    }

    private String truncate(String text, int maxLen) {
        return text.length() > maxLen ? text.substring(0, maxLen) : text;
    }
}
