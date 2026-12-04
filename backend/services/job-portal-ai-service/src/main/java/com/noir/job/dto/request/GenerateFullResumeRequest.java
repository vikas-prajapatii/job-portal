package com.noir.job.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.util.List;

@Data
public class GenerateFullResumeRequest {

    @NotBlank(message = "Target role or resume type is required")
    private String targetRole;

    private String resumeType;
    private String experienceLevel;
    private String templatePreference;
    private String customInstructions;

    // Contact details provided by user
    private String fullName;
    private String email;
    private String phone;
    private String city;
    private String country;
    private String linkedinUrl;
    private String githubUrl;
    private String portfolioUrl;

    // Structured or free-text sections provided by user
    private List<String> skills;
    private String educationDetails;
    private String experienceDetails;
    private String projectDetails;
    private String certificationDetails;
    private String languageDetails;
}
