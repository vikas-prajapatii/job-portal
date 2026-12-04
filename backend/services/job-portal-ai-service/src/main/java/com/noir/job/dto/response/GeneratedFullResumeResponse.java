package com.noir.job.dto.response;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;

import java.util.List;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class GeneratedFullResumeResponse {

    private String suggestedTitle;
    private String recommendedTemplate;
    private PersonalInfoData personalInfo;
    private String summary;
    private List<WorkExperienceData> workExperiences;
    private List<EducationData> educations;
    private List<SkillData> skills;
    private List<ProjectData> projects;
    private List<CertificationData> certifications;
    private List<LanguageData> languages;

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class PersonalInfoData {
        private String firstName;
        private String lastName;
        private String headline;
        private String email;
        private String phone;
        private String city;
        private String country;
        private String linkedinUrl;
        private String githubUrl;
        private String portfolioUrl;
    }

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class WorkExperienceData {
        private String companyName;
        private String jobTitle;
        private String employmentType;
        private String location;
        private String startDate;
        private String endDate;
        private Boolean isCurrentJob;
        private String description;
        private List<String> technologies;
    }

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class EducationData {
        private String institutionName;
        private String degree;
        private String fieldOfStudy;
        private String grade;
        private String startDate;
        private String endDate;
        private Boolean isCurrentlyStudying;
        private String description;
    }

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class SkillData {
        private String skillName;
        private String proficiencyLevel;
        private Integer yearsOfExperience;
    }

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ProjectData {
        private String title;
        private String description;
        private List<String> technologies;
        private String projectUrl;
        private String sourceCodeUrl;
        private Boolean isOngoing;
    }

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class CertificationData {
        private String name;
        private String issuingOrganization;
        private String issueDate;
        private String credentialId;
        private String credentialUrl;
    }

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class LanguageData {
        private String languageName;
        private String proficiency;
    }
}
