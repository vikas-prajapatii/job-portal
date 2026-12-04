package com.noir.job.dto.response;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;

import java.util.List;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class JobRecommendationsResponse {

    private String candidateProfileSummary;
    private List<String> detectedSkills;
    private List<RoleSuggestion> recommendedRoles;
    private List<MatchedJob> rankedJobs;

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class RoleSuggestion {
        private String roleTitle;
        private String fitLevel;
        private String reason;
    }

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class MatchedJob {
        private Long jobId;
        private String jobTitle;
        private int matchScore;
        private String recommendationTier;
        private List<String> matchedSkills;
        private List<String> missingSkills;
        private List<String> matchedCriteria;
        private List<String> unmatchedCriteria;
        private String whyItFits;
    }
}
