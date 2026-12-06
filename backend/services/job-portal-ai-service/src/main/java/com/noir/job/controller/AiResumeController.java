package com.noir.job.controller;

import com.noir.job.common.dto.response.ApiResponse;
import com.noir.job.dto.request.CareerFeedbackRequest;
import com.noir.job.dto.request.GenerateFullResumeRequest;
import com.noir.job.dto.request.ResumeExtractBytesRequest;
import com.noir.job.dto.request.ResumeImprovementRequest;
import com.noir.job.dto.request.ResumeParseRequest;
import com.noir.job.dto.request.ResumeSummaryRequest;
import com.noir.job.dto.request.WorkExperienceBulletRequest;
import com.noir.job.dto.response.AiTextResponse;
import com.noir.job.dto.response.CareerFeedbackResponse;
import com.noir.job.dto.response.GeneratedFullResumeResponse;
import com.noir.job.dto.response.ResumeAnalysisResponse;
import com.noir.job.dto.response.ResumeImprovementResponse;
import com.noir.job.dto.response.ResumeParseResponse;
import com.noir.job.dto.response.WorkExperienceBulletsResponse;
import com.noir.job.service.ResumeAiService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/ai/resume")
@RequiredArgsConstructor
public class AiResumeController {

    private final ResumeAiService resumeAiService;

    /**
     * Phase 2: Generate a professional summary for a resume.
     * Used in resume builder summary section.
     * POST /api/ai/resume/summary
     */
    @PostMapping("/summary")
    public ResponseEntity<ApiResponse<AiTextResponse>> generateSummary(
            @RequestBody ResumeSummaryRequest request) {
        AiTextResponse response = resumeAiService.generateProfessionalSummary(request);
        return ResponseEntity.ok(ApiResponse.success("Professional summary generated", response));
    }

    /**
     * Phase 2: Generate polished bullet points from raw work experience description.
     * Used in resume builder work experience section.
     * POST /api/ai/resume/experience-bullets
     */
    @PostMapping("/experience-bullets")
    public ResponseEntity<ApiResponse<WorkExperienceBulletsResponse>> generateBullets(
            @Valid @RequestBody WorkExperienceBulletRequest request) {
        WorkExperienceBulletsResponse response = resumeAiService.generateWorkExperienceBullets(request);
        return ResponseEntity.ok(ApiResponse.success("Bullet points generated", response));
    }

    /**
     * Phase 3: Parse a raw resume text into structured data.
     * Called by resume-service when processing a ResumeParseJob.
     * POST /api/ai/resume/parse
     */
    @PostMapping("/parse")
    public ResponseEntity<ApiResponse<ResumeParseResponse>> parseResume(
            @Valid @RequestBody ResumeParseRequest request) {
        ResumeParseResponse response = resumeAiService.parseResume(request);
        return ResponseEntity.ok(ApiResponse.success("Resume parsed successfully", response));
    }

    /**
     * Phase 4: Get specific improvement suggestions for a resume.
     * POST /api/ai/resume/improvements
     */
    @PostMapping("/improvements")
    public ResponseEntity<ApiResponse<ResumeImprovementResponse>> getImprovements(
            @Valid @RequestBody ResumeImprovementRequest request) {
        ResumeImprovementResponse response = resumeAiService.getResumeImprovementTips(request);
        return ResponseEntity.ok(ApiResponse.success("Resume improvements analyzed", response));
    }

    /**
     * AI Career Feedback Engine: holistic feedback covering shortlisting issues,
     * improvements, and recommended job targets.
     * POST /api/ai/resume/career-feedback
     */
    @PostMapping("/career-feedback")
    public ResponseEntity<ApiResponse<CareerFeedbackResponse>> getCareerFeedback(
            @Valid @RequestBody CareerFeedbackRequest request) {
        CareerFeedbackResponse response = resumeAiService
                .getCareerFeedback(request);
        return ResponseEntity.ok(ApiResponse.success("Career feedback generated", response));
    }

    /**
     * Extract readable text from an uploaded PDF, DOC, DOCX, or TXT resume file.
     * POST /api/ai/resume/extract-text
     */
    @PostMapping(value = "/extract-text", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<AiTextResponse>> extractResumeText(
            @RequestParam("file") MultipartFile file) {
        AiTextResponse response = resumeAiService.extractResumeText(file);
        return ResponseEntity.ok(ApiResponse.success("Resume text extracted", response));
    }

    /**
     * Extract readable text from base64-encoded PDF/DOC/DOCX/TXT bytes (inter-service JSON Feign).
     * POST /api/ai/resume/extract-text-bytes
     */
    @PostMapping("/extract-text-bytes")
    public ResponseEntity<ApiResponse<AiTextResponse>> extractResumeTextFromBytes(
            @Valid @RequestBody ResumeExtractBytesRequest request) {
        AiTextResponse response = resumeAiService.extractResumeTextFromBytes(request);
        return ResponseEntity.ok(ApiResponse.success("Resume text extracted", response));
    }

    /**
     * Analyze an uploaded PDF, DOC, DOCX, or TXT resume file using Gemini AI.
     * POST /api/ai/resume/analyze-file
     */
    @PostMapping(value = "/analyze-file", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<ResumeAnalysisResponse>> analyzeResumeFile(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "targetJobTitle", required = false) String targetJobTitle) {
        ResumeAnalysisResponse response = resumeAiService.analyzeResumeFile(file, targetJobTitle);
        return ResponseEntity.ok(ApiResponse.success("Resume analyzed successfully", response));
    }

    /**
     * Analyze plain-text resume content (e.g., from a saved builder resume).
     * POST /api/ai/resume/analyze
     */
    @PostMapping("/analyze")
    public ResponseEntity<ApiResponse<ResumeAnalysisResponse>> analyzeResumeText(
            @Valid @RequestBody ResumeImprovementRequest request) {
        ResumeAnalysisResponse response = resumeAiService.analyzeResumeText(
                request.getResumeContent(),
                request.getTargetJobTitle(),
                null);
        return ResponseEntity.ok(ApiResponse.success("Resume analyzed successfully", response));
    }

    /**
     * AI Full Resume Generator (ChatGPT/Gemini-style prompt + user details -> complete structured resume).
     * POST /api/ai/resume/generate-full
     */
    @PostMapping("/generate-full")
    public ResponseEntity<ApiResponse<GeneratedFullResumeResponse>> generateFullResume(
            @Valid @RequestBody GenerateFullResumeRequest request) {
        GeneratedFullResumeResponse response = resumeAiService.generateFullResume(request);
        return ResponseEntity.ok(ApiResponse.success("Complete resume generated by AI", response));
    }
}
