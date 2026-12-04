package com.noir.job.dto.response;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;

import java.util.List;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class SkillsGapResponse {

    private Integer readinessScore;
    private List<String> extractedCandidateSkills;
    private List<String> targetRoleSkills;
    private List<String> matchedSkills;
    private List<String> missingSkills;
    private List<String> partialMatch;
    private List<String> prioritySkillsToLearn;
    private List<LearningRecommendation> learningRecommendations;
    private List<String> projectIdeas;
    private String overallReadiness;
    private String summary;

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class LearningRecommendation {
        private String skill;
        private String priority;
        private String estimatedTime;
        private String why;
        private String howToLearn;
    }
}
