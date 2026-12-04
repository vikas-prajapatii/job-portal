package com.noir.job.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import lombok.Data;

import java.util.List;

@Data
public class JobRecommendationsRequest {

    private String resumeContent;
    private List<String> candidateSkills;
    private String candidateExperienceLevel;
    private List<String> preferredWorkModes;
    private List<String> preferredJobTypes;
    private Long minSalary;
    private String preferredLocation;

    @NotEmpty(message = "At least one job listing is required for matching")
    @Valid
    private List<JobSummaryInput> jobs;

    @Data
    public static class JobSummaryInput {
        private Long id;
        private String title;
        private String companyName;
        private String location;
        private String workMode;
        private String jobType;
        private String experienceLevel;
        private Long minSalary;
        private Long maxSalary;
        private String currency;
        private List<String> skills;
        private String description;
    }
}
