package com.noir.job.dto.response;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;

import java.util.List;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class ResumeAnalysisResponse {

    private int overallScore;
    private String summary;
    private List<String> strengths;
    private List<Improvement> improvements;
    private List<String> keywords;
    private String fileName;
    private Integer extractedCharCount;

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class Improvement {
        private String section;
        private String issue;
        private String suggestion;
        private String priority;
    }
}
