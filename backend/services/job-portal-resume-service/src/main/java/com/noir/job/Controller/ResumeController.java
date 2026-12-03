package com.noir.job.controller;

import com.noir.job.common.domain.ResumeVisibility;
import com.noir.job.common.dto.response.ApiResponse;
import com.noir.job.common.exception.ResourceNotFoundException;
import com.noir.job.dto.request.CreateResumeRequest;
import com.noir.job.dto.request.UpdatePersonalInfoRequest;
import com.noir.job.dto.request.UpdateResumeRequest;
import com.noir.job.dto.response.ResumeResponse;
import com.noir.job.entity.UploadedResumeFile;
import com.noir.job.service.ResumeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/api/resumes")
@RequiredArgsConstructor
public class ResumeController {

    private final ResumeService resumeService;

    @PostMapping
    public ResponseEntity<ResumeResponse> createResume(
            @RequestHeader("X-User-Id") Long candidateId,
            @RequestBody @Valid CreateResumeRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(resumeService.createResume(candidateId, req));
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ResumeResponse> uploadResume(
            @RequestHeader("X-User-Id") Long candidateId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "visibility", required = false, defaultValue = "PRIVATE") ResumeVisibility visibility,
            @RequestParam(value = "isDefault", required = false, defaultValue = "false") Boolean isDefault) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(resumeService.uploadResume(candidateId, file, title, visibility, isDefault));
    }

    @GetMapping("/{resumeId}/file")
    public ResponseEntity<byte[]> getResumeFile(
            @PathVariable Long resumeId,
            @RequestHeader("X-User-Id") Long requesterId,
            @RequestParam(value = "download", defaultValue = "false") boolean download)
            throws ResourceNotFoundException {
        UploadedResumeFile file = resumeService.getResumeFile(resumeId, requesterId);
        MediaType mediaType;
        try {
            mediaType = MediaType.parseMediaType(file.getContentType());
        } catch (IllegalArgumentException ex) {
            mediaType = MediaType.APPLICATION_OCTET_STREAM;
        }
        ContentDisposition disposition = (download ? ContentDisposition.attachment() : ContentDisposition.inline())
                .filename(file.getFileName(), StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .contentLength(file.getFileSize())
                .body(file.getData());
    }

    @GetMapping("/{resumeId}")
    public ResponseEntity<ResumeResponse> getResumeById(
            @PathVariable Long resumeId,
            @RequestHeader("X-User-Id") Long candidateId) throws ResourceNotFoundException {
        return ResponseEntity.ok(resumeService.getResumeById(resumeId, candidateId));
    }

    @GetMapping("/my")
    public ResponseEntity<List<ResumeResponse>> getMyResumes(
            @RequestHeader("X-User-Id") Long candidateId) {
        return ResponseEntity.ok(resumeService.getMyResumes(candidateId));
    }

    @PutMapping("/{resumeId}/personal-info")
    public ResponseEntity<ResumeResponse> updatePersonalInfo(
            @PathVariable Long resumeId,
            @RequestHeader("X-User-Id") Long candidateId,
            @RequestBody @Valid UpdatePersonalInfoRequest req) throws ResourceNotFoundException {
        return ResponseEntity.ok(resumeService.updatePersonalInfo(resumeId, candidateId, req));
    }

    @PatchMapping("/{resumeId}/summary")
    public ResponseEntity<ResumeResponse> updateSummary(
            @PathVariable Long resumeId,
            @RequestHeader("X-User-Id") Long candidateId,
            @RequestParam String summary) throws ResourceNotFoundException {
        return ResponseEntity.ok(resumeService.updateSummary(resumeId, candidateId, summary));
    }

    @PutMapping("/{resumeId}")
    public ResponseEntity<ResumeResponse> updateResume(
            @PathVariable Long resumeId,
            @RequestHeader("X-User-Id") Long candidateId,
            @RequestBody @Valid UpdateResumeRequest req) throws ResourceNotFoundException {
        return ResponseEntity.ok(resumeService.updateResume(resumeId, candidateId, req));
    }

    @PatchMapping("/{resumeId}/set-default")
    public ResponseEntity<ResumeResponse> setDefaultResume(
            @PathVariable Long resumeId,
            @RequestHeader("X-User-Id") Long candidateId) throws ResourceNotFoundException {
        return ResponseEntity.ok(resumeService.setDefaultResume(resumeId, candidateId));
    }

    @DeleteMapping("/{resumeId}")
    public ResponseEntity<ApiResponse> deleteResume(
            @PathVariable Long resumeId,
            @RequestHeader("X-User-Id") Long candidateId) throws ResourceNotFoundException {
        resumeService.deleteResume(resumeId, candidateId);
        return ResponseEntity.ok(new ApiResponse("Resume deleted successfully", true));
    }
}
