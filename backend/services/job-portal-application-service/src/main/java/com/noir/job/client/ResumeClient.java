package com.noir.job.client;

import com.noir.job.common.dto.response.ResumeResponse;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;

@FeignClient(name = "job-portal-resume-service")
public interface ResumeClient {

    @GetMapping("/api/resumes/{resumeId}")
    ResumeResponse getResumeById(
            @PathVariable Long resumeId,
            @RequestHeader("X-User-Id") Long candidateId);

    @GetMapping("/api/resumes/{resumeId}/file")
    ResponseEntity<byte[]> getResumeFile(
            @PathVariable Long resumeId,
            @RequestHeader("X-User-Id") Long requesterId);
}
