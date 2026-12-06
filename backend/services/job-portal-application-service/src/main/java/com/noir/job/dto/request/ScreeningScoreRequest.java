package com.noir.job.dto.request;

import lombok.Builder;
import lombok.Data;

import java.util.List;

/**
 * Local copy of the AI service's ScreeningScoreRequest — used by AiClient Feign call.
 */
@Data
@Builder
public class ScreeningScoreRequest {

    private String jobTitle;
    private String jobType;
    private String experienceLevel;
    private List<String> requiredSkills;
    private String responsibilities;
    private String jobDescription;
    private String jobRequirements;

    private String candidateSummary;
    private List<String> candidateSkills;
    private List<String> candidateExperience;
    private List<String> candidateEducation;
    private List<String> candidateProjects;
    private List<String> candidateCertifications;
    private String resumeContent;
}
