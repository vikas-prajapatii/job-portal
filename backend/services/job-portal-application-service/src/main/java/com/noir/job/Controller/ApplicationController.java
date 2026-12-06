package com.noir.job.controller;

import com.noir.job.common.dto.response.ApiResponse;
import com.noir.job.common.dto.response.ApplicationResponse;
import com.noir.job.common.exception.ApplicationException;
import com.noir.job.common.exception.ResourceNotFoundException;
import com.noir.job.dto.request.CompanyApplicationFilterRequest;
import com.noir.job.dto.request.CreateApplicationRequest;
import com.noir.job.dto.request.UpdateApplicationStatusRequest;
import com.noir.job.dto.request.WithdrawApplicationRequest;
import com.noir.job.service.ApplicationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/applications")
@RequiredArgsConstructor
public class ApplicationController {

    private final ApplicationService applicationService;

    // ── Create ────────────────────────────────────────────────────────────────

    @PostMapping
    public ResponseEntity<ApplicationResponse> createApplication(
            @RequestHeader("X-User-Id") Long candidateId,
            @RequestBody @Valid CreateApplicationRequest req)
            throws ApplicationException {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(applicationService.createApplication(candidateId, req));
    }

    // ── Read ──────────────────────────────────────────────────────────────────

    @GetMapping("/{id}")
    public ResponseEntity<ApplicationResponse> getApplicationById(
            @PathVariable Long id) throws ResourceNotFoundException {
        return ResponseEntity.ok(applicationService.getApplicationById(id));
    }

    @GetMapping("/my")
    public ResponseEntity<List<ApplicationResponse>> getMyApplications(
            @RequestHeader("X-User-Id") Long candidateId) {
        return ResponseEntity.ok(applicationService.getMyApplications(candidateId));
    }

    @GetMapping("/job/{jobId}")
    public ResponseEntity<List<ApplicationResponse>> getApplicationsForJob(
            @PathVariable Long jobId) {
        return ResponseEntity.ok(applicationService.getApplicationsForJob(jobId));
    }

    /**
     * Returns all applications for a company with optional filters.
     * Results are always ordered by appliedAt DESC (newest first).
     *
     * Filters: ?jobId=5 &status=REVIEWING &source=DIRECT
     *          &isRead=false &isStarred=true
     *          &appliedFrom=2025-01-01 &appliedTo=2025-03-31
     */
    @GetMapping("/company")
    public ResponseEntity<List<ApplicationResponse>> getApplicationsForCompany(
            @RequestHeader("X-User-Id") Long userId,
            @ModelAttribute CompanyApplicationFilterRequest filter) throws ResourceNotFoundException {
        return ResponseEntity.ok(applicationService.getApplicationsForCompany(
                userId, filter));
    }

    // ── Status transitions ────────────────────────────────────────────────────

    @PatchMapping("/{id}/status")
    public ResponseEntity<ApplicationResponse> updateStatus(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long employerId,
            @RequestBody @Valid UpdateApplicationStatusRequest req)
            throws ResourceNotFoundException, ApplicationException {
        return ResponseEntity.ok(applicationService.updateStatus(id, employerId, req));
    }

    @PatchMapping("/{id}/withdraw")
    public ResponseEntity<ApplicationResponse> withdraw(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long candidateId,
            @RequestBody WithdrawApplicationRequest req)
            throws ResourceNotFoundException, ApplicationException {
        return ResponseEntity.ok(applicationService.withdraw(id, candidateId, req));
    }

    // ── Tracking flags ────────────────────────────────────────────────────────

    @PatchMapping("/{id}/read")
    public ResponseEntity<ApplicationResponse> markAsRead(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long employerId)
            throws ResourceNotFoundException, ApplicationException {
        return ResponseEntity.ok(applicationService.markAsRead(id, employerId));
    }

    @PatchMapping("/{id}/star")
    public ResponseEntity<ApplicationResponse> toggleStar(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long employerId)
            throws ResourceNotFoundException, ApplicationException {
        return ResponseEntity.ok(applicationService.toggleStar(id, employerId));
    }

    @PostMapping("/{id}/rescreen")
    public ResponseEntity<ApplicationResponse> rescreenApplication(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long employerId)
            throws ResourceNotFoundException, ApplicationException {
        return ResponseEntity.ok(applicationService.rescreenApplication(id, employerId));
    }

    @PostMapping(value = "/{id}/rescreen-file", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApplicationResponse> rescreenApplicationWithFile(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long employerId,
            @RequestParam("file") MultipartFile file)
            throws ResourceNotFoundException, ApplicationException {
        return ResponseEntity.ok(applicationService.rescreenApplicationWithFile(id, employerId, file));
    }

    @GetMapping("/{id}/resume")
    public ResponseEntity<com.noir.job.common.dto.response.ResumeResponse> getCandidateResume(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long employerId)
            throws ResourceNotFoundException, ApplicationException {
        return ResponseEntity.ok(applicationService.getCandidateResume(id, employerId));
    }

    @GetMapping("/{id}/resume/file")
    public ResponseEntity<byte[]> getCandidateResumeFile(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long employerId,
            @RequestParam(value = "download", defaultValue = "false") boolean download)
            throws ResourceNotFoundException, ApplicationException {
        return applicationService.getCandidateResumeFile(id, employerId, download);
    }

    @PostMapping("/company/rescreen")
    public ResponseEntity<List<ApplicationResponse>> rescreenCompanyApplications(
            @RequestHeader("X-User-Id") Long employerId)
            throws ResourceNotFoundException {
        return ResponseEntity.ok(applicationService.rescreenCompanyApplications(employerId));
    }

    // ── Internal (called by job-service after a job is edited) ───────────────

    @PostMapping("/internal/jobs/{jobId}/mark-stale")
    public ResponseEntity<Void> markScreeningsStale(@PathVariable Long jobId) {
        applicationService.markScreeningsStaleForJob(jobId);
        return ResponseEntity.noContent().build();
    }

    // ── Delete ────────────────────────────────────────────────────────────────

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse> deleteApplication(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long candidateId)
            throws ResourceNotFoundException, ApplicationException {
        applicationService.deleteApplication(id, candidateId);
        return ResponseEntity.ok(new ApiResponse("Application deleted successfully", true));
    }
}
