package com.noir.job.service;

import com.noir.job.client.AiClient;
import com.noir.job.client.JobClient;
import com.noir.job.client.ResumeClient;
import com.noir.job.common.domain.AiShortlistStatus;
import com.noir.job.common.dto.response.ApiResponse;
import com.noir.job.common.dto.response.CertificationResponse;
import com.noir.job.common.dto.response.EducationResponse;
import com.noir.job.common.dto.response.JobResponse;
import com.noir.job.common.dto.response.JobSkillResponse;
import com.noir.job.common.dto.response.ProjectResponse;
import com.noir.job.common.dto.response.ResumeResponse;
import com.noir.job.common.dto.response.ResumeSkillResponse;
import com.noir.job.common.dto.response.WorkExperienceResponse;
import com.noir.job.dto.request.ResumeExtractBytesRequest;
import com.noir.job.dto.request.ScreeningScoreRequest;
import com.noir.job.dto.response.AiTextResponse;
import com.noir.job.dto.response.ScreeningScoreResponse;
import com.noir.job.entity.Application;
import com.noir.job.entity.ApplicationScreening;
import com.noir.job.repository.ApplicationRepository;
import com.noir.job.repository.ApplicationScreeningRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ApplicationScreeningService {

    private static final String SCREENING_VERSION = "v2";

    private final ApplicationRepository applicationRepository;
    private final ApplicationScreeningRepository screeningRepository;
    private final JobClient jobClient;
    private final ResumeClient resumeClient;
    private final AiClient aiClient;

    /**
     * Runs in a background thread — caller returns immediately.
     * Retries the AI call up to 3 times with exponential backoff before giving up.
     */
    @Async("screeningExecutor")
    @Transactional
    public void screenAsync(Long applicationId, Long candidateId, Long jobId, Long resumeId) {
        log.info("Background screening started — applicationId={}", applicationId);
        try {
            performScreening(applicationId, candidateId, jobId, resumeId);
        } catch (Exception ex) {
            log.error("Screening failed for applicationId={}: {}", applicationId, ex.getMessage(), ex);
            // Fail silently — employer sees "Not Screened" until a re-trigger is used.
        }
    }

    /**
     * Synchronous screening / re-screening for an existing application.
     */
    @Transactional
    public void screenNow(Application application) {
        log.info("Re-screening started — applicationId={}", application.getId());
        performScreening(
                application.getId(),
                application.getCandidateId(),
                application.getJobId(),
                application.getResumeId(),
                null,
                null
        );
    }

    /**
     * Synchronous manual screening using an employer-provided resume file.
     */
    @Transactional
    public void screenWithManualFile(Application application, String fileName, byte[] fileBytes) {
        log.info("Manual file screening started — applicationId={}, file={}", application.getId(), fileName);
        performScreening(
                application.getId(),
                application.getCandidateId(),
                application.getJobId(),
                application.getResumeId(),
                fileName,
                fileBytes
        );
    }

    private void performScreening(Long applicationId, Long candidateId, Long jobId, Long resumeId) {
        performScreening(applicationId, candidateId, jobId, resumeId, null, null);
    }

    private void performScreening(Long applicationId, Long candidateId, Long jobId, Long resumeId,
                                  String overrideFileName, byte[] overrideFileBytes) {
        JobResponse job = jobClient.getJobById(jobId);
        boolean usingManualFile = overrideFileBytes != null && overrideFileBytes.length > 0;
        ResumeResponse resume = usingManualFile ? null : resumeClient.getResumeById(resumeId, candidateId);

        List<String> requiredSkills = job.getSkills() != null
                ? job.getSkills().stream().map(JobSkillResponse::getName).collect(Collectors.toList())
                : Collections.emptyList();

        List<String> candidateSkills = resume != null && resume.getSkills() != null
                ? resume.getSkills().stream().map(ResumeSkillResponse::getSkillName).collect(Collectors.toList())
                : Collections.emptyList();

        List<String> candidateExperience = resume != null && resume.getWorkExperiences() != null
                ? resume.getWorkExperiences().stream()
                        .map(ApplicationScreeningService::formatExperience)
                        .collect(Collectors.toList())
                : Collections.emptyList();

        List<String> candidateEducation = resume != null && resume.getEducations() != null
                ? resume.getEducations().stream()
                        .map(ApplicationScreeningService::formatEducation)
                        .collect(Collectors.toList())
                : Collections.emptyList();

        List<String> candidateProjects = resume != null && resume.getProjects() != null
                ? resume.getProjects().stream()
                        .map(ApplicationScreeningService::formatProject)
                        .collect(Collectors.toList())
                : Collections.emptyList();

        List<String> candidateCertifications = resume != null && resume.getCertifications() != null
                ? resume.getCertifications().stream()
                        .map(ApplicationScreeningService::formatCertification)
                        .collect(Collectors.toList())
                : Collections.emptyList();

        String resumeContent = usingManualFile
                ? extractTextFromBytes(overrideFileName, overrideFileBytes)
                : resolveResumeContent(
                        resume, resumeId, candidateId,
                        candidateSkills, candidateExperience, candidateProjects, candidateEducation, candidateCertifications
                );

        ScreeningScoreRequest request = ScreeningScoreRequest.builder()
                .jobTitle(job.getTitle())
                .jobType(job.getJobType() != null ? job.getJobType().name() : null)
                .experienceLevel(job.getExperienceLevel() != null ? job.getExperienceLevel().name() : null)
                .requiredSkills(requiredSkills)
                .responsibilities(job.getResponsibilities())
                .jobDescription(job.getDescription())
                .jobRequirements(job.getRequirements())
                .candidateSummary(resume != null ? resume.getSummary() : null)
                .candidateSkills(candidateSkills)
                .candidateExperience(candidateExperience)
                .candidateEducation(candidateEducation)
                .candidateProjects(candidateProjects)
                .candidateCertifications(candidateCertifications)
                .resumeContent(resumeContent)
                .build();

        ScreeningScoreResponse result = callAiWithRetry(request, applicationId);
        int overall = result.getScore();
        AiShortlistStatus shortlistStatus = resolveStatus(overall);
        String selectionDecision = resolveDecision(result.getSelectionDecision(), overall);
        String decisionReason = resolveDecisionReason(result);

        ApplicationScreening screening = screeningRepository.findByApplicationId(applicationId)
                .orElseGet(() -> ApplicationScreening.builder().applicationId(applicationId).build());

        screening.setOverallScore(overall);
        screening.setSkillsMatchScore(result.getSkillsMatchScore());
        screening.setExperienceMatchScore(result.getExperienceMatchScore());
        screening.setEducationMatchScore(result.getEducationMatchScore());
        screening.setShortlistStatus(shortlistStatus);
        screening.setSelectionDecision(selectionDecision);
        screening.setDecisionReason(decisionReason);
        screening.setSummary(result.getSummary());
        screening.setMatchedSkills(mutableList(result.getMatchedSkills()));
        screening.setMissingSkills(mutableList(result.getMissingSkills()));
        screening.setStrengths(mutableList(result.getStrengths()));
        screening.setConcerns(mutableList(result.getConcerns()));
        screening.setIsStale(false);
        screening.setScreeningVersion(SCREENING_VERSION);
        screeningRepository.save(screening);

        applicationRepository.findById(applicationId).ifPresent(app -> {
            app.setAiScore(overall);
            app.setAiShortlistStatus(shortlistStatus);
            applicationRepository.save(app);
        });

        log.info("Screening complete — applicationId={}, score={}, status={}, decision={}",
                applicationId, overall, shortlistStatus, selectionDecision);
    }

    private String extractTextFromBytes(String fileName, byte[] bytes) {
        String resolvedName = (fileName != null && !fileName.isBlank()) ? fileName : "resume.pdf";
        String encoded = Base64.getEncoder().encodeToString(bytes);
        ApiResponse<AiTextResponse> extracted = aiClient.extractResumeTextFromBytes(
                new ResumeExtractBytesRequest(resolvedName, encoded));
        if (extracted != null && extracted.getData() != null
                && extracted.getData().getContent() != null
                && !extracted.getData().getContent().isBlank()) {
            return extracted.getData().getContent();
        }
        return "";
    }

    private static String resolveDecision(String rawDecision, int score) {
        if (rawDecision != null && !rawDecision.isBlank()) {
            String upper = rawDecision.trim().toUpperCase().replace(' ', '_');
            if ("SELECTED".equals(upper) || "NEEDS_REVIEW".equals(upper) || "NOT_SELECTED".equals(upper)) {
                return upper;
            }
        }
        if (score >= 75) return "SELECTED";
        if (score >= 50) return "NEEDS_REVIEW";
        return "NOT_SELECTED";
    }

    private static String resolveDecisionReason(ScreeningScoreResponse result) {
        if (result.getDecisionReason() != null && !result.getDecisionReason().isBlank()) {
            return result.getDecisionReason().trim();
        }
        if (result.getSummary() != null && !result.getSummary().isBlank()) {
            return result.getSummary().trim();
        }
        return null;
    }

    private String resolveResumeContent(ResumeResponse resume,
                                        Long resumeId,
                                        Long candidateId,
                                        List<String> skills,
                                        List<String> experiences,
                                        List<String> projects,
                                        List<String> educations,
                                        List<String> certifications) {
        if (resume.getUploadedFileUrl() != null && !resume.getUploadedFileUrl().isBlank()) {
            try {
                ResponseEntity<byte[]> fileResp = resumeClient.getResumeFile(resumeId, candidateId);
                byte[] bytes = fileResp != null ? fileResp.getBody() : null;
                if (bytes != null && bytes.length > 0) {
                    String fileName = resume.getUploadedFileName() != null && !resume.getUploadedFileName().isBlank()
                            ? resume.getUploadedFileName()
                            : "resume.pdf";
                    String encoded = Base64.getEncoder().encodeToString(bytes);
                    ApiResponse<AiTextResponse> extracted = aiClient.extractResumeTextFromBytes(
                            new ResumeExtractBytesRequest(fileName, encoded));
                    if (extracted != null && extracted.getData() != null
                            && extracted.getData().getContent() != null
                            && !extracted.getData().getContent().isBlank()) {
                        return extracted.getData().getContent();
                    }
                }
            } catch (Exception ex) {
                log.warn("Failed to extract uploaded resume file for resumeId={}: {}", resumeId, ex.getMessage());
            }
        }

        StringBuilder sb = new StringBuilder();
        if (resume.getSummary() != null && !resume.getSummary().isBlank()) {
            sb.append("Summary: ").append(resume.getSummary()).append("\n\n");
        }
        if (!skills.isEmpty()) {
            sb.append("Skills: ").append(String.join(", ", skills)).append("\n\n");
        }
        if (!projects.isEmpty()) {
            sb.append("Projects:\n- ").append(String.join("\n- ", projects)).append("\n\n");
        }
        if (!experiences.isEmpty()) {
            sb.append("Work Experience:\n- ").append(String.join("\n- ", experiences)).append("\n\n");
        }
        if (!educations.isEmpty()) {
            sb.append("Education:\n- ").append(String.join("\n- ", educations)).append("\n\n");
        }
        if (!certifications.isEmpty()) {
            sb.append("Certifications:\n- ").append(String.join("\n- ", certifications)).append("\n");
        }
        return sb.toString().trim();
    }

    private static List<String> mutableList(List<String> items) {
        return items != null ? new ArrayList<>(items) : new ArrayList<>();
    }

    private ScreeningScoreResponse callAiWithRetry(ScreeningScoreRequest request, Long applicationId) {
        int maxAttempts = 3;
        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                return aiClient.scoreCandidate(request).getData();
            } catch (Exception ex) {
                if (attempt == maxAttempts) {
                    throw ex;
                }
                log.warn("AI scoring attempt {}/{} failed for applicationId={}, retrying in {}s...",
                        attempt, maxAttempts, applicationId, attempt);
                try {
                    Thread.sleep(1000L * attempt);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    throw new RuntimeException("Screening interrupted", ie);
                }
            }
        }
        throw new IllegalStateException("unreachable");
    }

    private static AiShortlistStatus resolveStatus(int score) {
        if (score >= 90) return AiShortlistStatus.AUTO_SHORTLISTED;
        if (score >= 75) return AiShortlistStatus.REVIEW_RECOMMENDED;
        if (score >= 50) return AiShortlistStatus.PENDING_REVIEW;
        return AiShortlistStatus.LOW_MATCH;
    }

    private static String formatExperience(WorkExperienceResponse w) {
        StringBuilder sb = new StringBuilder();
        if (w.getJobTitle() != null)    sb.append(w.getJobTitle());
        if (w.getCompanyName() != null) sb.append(" at ").append(w.getCompanyName());
        if (w.getTechnologies() != null && !w.getTechnologies().isEmpty()) {
            sb.append(" [").append(String.join(", ", w.getTechnologies())).append("]");
        }
        if (w.getDescription() != null) sb.append(": ").append(w.getDescription());
        return sb.toString();
    }

    private static String formatEducation(EducationResponse e) {
        StringBuilder sb = new StringBuilder();
        if (e.getDegree() != null)          sb.append(e.getDegree());
        if (e.getFieldOfStudy() != null)    sb.append(" in ").append(e.getFieldOfStudy());
        if (e.getInstitutionName() != null) sb.append(" from ").append(e.getInstitutionName());
        if (e.getGrade() != null)           sb.append(" (").append(e.getGrade()).append(")");
        return sb.toString();
    }

    private static String formatProject(ProjectResponse p) {
        StringBuilder sb = new StringBuilder();
        if (p.getTitle() != null) sb.append(p.getTitle());
        if (p.getTechnologies() != null && !p.getTechnologies().isEmpty()) {
            sb.append(" [Tech: ").append(String.join(", ", p.getTechnologies())).append("]");
        }
        if (p.getDescription() != null && !p.getDescription().isBlank()) {
            sb.append(": ").append(p.getDescription());
        }
        return sb.toString();
    }

    private static String formatCertification(CertificationResponse c) {
        StringBuilder sb = new StringBuilder();
        if (c.getName() != null) sb.append(c.getName());
        if (c.getIssuingOrganization() != null && !c.getIssuingOrganization().isBlank()) {
            sb.append(" (").append(c.getIssuingOrganization()).append(")");
        }
        return sb.toString();
    }
}
