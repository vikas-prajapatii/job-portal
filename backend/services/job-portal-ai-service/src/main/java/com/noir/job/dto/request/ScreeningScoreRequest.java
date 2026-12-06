package com.noir.job.dto.request;

import lombok.Data;

import java.util.List;

@Data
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
