package com.noir.job.service.impl;

import com.noir.job.client.CompanyClient;
import com.noir.job.client.JobClient;
import com.noir.job.client.ResumeClient;
import com.noir.job.client.UserClient;
import com.noir.job.common.domain.ApplicationStatus;
import com.noir.job.common.dto.response.*;
import com.noir.job.common.exception.ApplicationException;
import com.noir.job.common.exception.ResourceNotFoundException;
import com.noir.job.dto.request.CompanyApplicationFilterRequest;
import com.noir.job.dto.request.CreateApplicationRequest;
import com.noir.job.dto.request.UpdateApplicationStatusRequest;
import com.noir.job.dto.request.WithdrawApplicationRequest;
import com.noir.job.entity.Application;
import com.noir.job.entity.ApplicationNote;
import com.noir.job.entity.ApplicationScreening;
import com.noir.job.entity.ApplicationStatusHistory;
import com.noir.job.mapper.ApplicationMapper;
import com.noir.job.event.ApplicationEventPublisher;
import com.noir.job.service.ApplicationScreeningService;
import com.noir.job.repository.ApplicationNoteRepository;
import com.noir.job.repository.ApplicationRepository;
import com.noir.job.repository.ApplicationScreeningRepository;
import com.noir.job.repository.ApplicationSpecification;
import com.noir.job.repository.ApplicationStatusHistoryRepository;
import com.noir.job.service.ApplicationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import org.springframework.data.domain.Sort;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ApplicationServiceImpl implements ApplicationService {

    private final ApplicationRepository applicationRepository;
    private final ApplicationScreeningRepository screeningRepository;
    private final ApplicationStatusHistoryRepository historyRepository;
    private final ApplicationNoteRepository noteRepository;
    private final JobClient jobClient;
    private final ResumeClient resumeClient;
    private final CompanyClient companyClient;
    private final UserClient userClient;
    private final ApplicationScreeningService screeningService;
    private final ApplicationEventPublisher eventPublisher;

    // ── Create ────────────────────────────────────────────────────────────────

    @Override
    @Transactional
    public ApplicationResponse createApplication(Long candidateId,
                                                 CreateApplicationRequest req)
            throws ApplicationException {
        if (applicationRepository.existsByCandidateIdAndJobId(candidateId, req.getJobId())) {
            throw new ApplicationException("You have already applied for this job");
        }

        // Fetch job to resolve companyId and employerId
        JobResponse job = jobClient.getJobById(req.getJobId());

        // Validate resume belongs to the candidate (security check only)
        ResumeResponse resume = resumeClient.getResumeById(req.getResumeId(), candidateId);
        if (!resume.getCandidateId().equals(candidateId)) {
            throw new ApplicationException("Resume does not belong to you");
        }

        Application application = ApplicationMapper.toEntity(req, candidateId,
                job.getCompany().getId(), job.getEmployerId());

        application = applicationRepository.save(application);

        ApplicationStatusHistory initialHistory = ApplicationStatusHistory.builder()
                .application(application)
                .fromStatus(null)
                .toStatus(ApplicationStatus.PENDING)
                .changedByUserId(candidateId)
                .note("Application submitted")
                .build();
        historyRepository.save(initialHistory);

        // Fire-and-forget — AI screening runs in a background thread, no callback needed
        screeningService.screenAsync(application.getId(), candidateId, req.getJobId(), req.getResumeId());

        return buildFullResponse(application);
    }

    // ── Read ──────────────────────────────────────────────────────────────────

    @Override
    @Transactional(readOnly = true)
    public ApplicationResponse getApplicationById(Long id) throws ResourceNotFoundException {
        Application application = getApplicationEntity(id);
        return buildFullResponse(application);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ApplicationResponse> getMyApplications(Long candidateId) {
        return applicationRepository.findByCandidateId(candidateId).stream()
                .map(this::buildFullResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ApplicationResponse> getApplicationsForJob(Long jobId) {
        return applicationRepository.findByJobId(jobId).stream()
                .map(this::buildFullResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ApplicationResponse> getApplicationsForCompany(
            Long userId,
            CompanyApplicationFilterRequest filter
    ) throws ResourceNotFoundException {
        Long companyId = companyClient.getMyCompany(userId).getId();

        LocalDateTime from = filter.getAppliedFrom() != null
                ? filter.getAppliedFrom().atStartOfDay() : null;
        LocalDateTime to = filter.getAppliedTo() != null
                ? filter.getAppliedTo().atTime(LocalTime.MAX) : null;

        Sort sort = buildSort(filter.getSortBy());

        return applicationRepository.findAll(
                ApplicationSpecification.forCompanyWithFilters(
                        companyId,
                        filter.getJobId(),
                        filter.getStatus(),
                        filter.getSource(),
                        filter.getIsRead(),
                        filter.getIsStarred(),
                        from,
                        to,
                        filter.getAiShortlistStatus(),
                        filter.getMinAiScore()
                ), sort).stream()
                .map(this::buildFullResponse)
                .collect(Collectors.toList());
    }

    // ── Status update ─────────────────────────────────────────────────────────

    @Override
    @Transactional
    public ApplicationResponse updateStatus(Long applicationId, Long employerId,
                                             UpdateApplicationStatusRequest req)
            throws ResourceNotFoundException, ApplicationException {
        Application application = getApplicationEntity(applicationId);
        assertEmployer(application, employerId);

        if (application.getStatus() == ApplicationStatus.WITHDRAWN) {
            throw new ApplicationException("Cannot update status of a withdrawn application");
        }
        if (application.getStatus() == req.getStatus()) {
            throw new ApplicationException("Application is already in status: " + req.getStatus());
        }

        ApplicationStatus oldStatus = application.getStatus();
        application.setStatus(req.getStatus());
        application = applicationRepository.save(application);

        historyRepository.save(ApplicationStatusHistory.builder()
                .application(application)
                .fromStatus(oldStatus)
                .toStatus(req.getStatus())
                .changedByUserId(employerId)
                .note(req.getNote())
                .build());

        eventPublisher.publishStatusChanged(application, oldStatus, req.getNote());

        return buildFullResponse(application);
    }

    // ── Withdraw ──────────────────────────────────────────────────────────────

    @Override
    @Transactional
    public ApplicationResponse withdraw(Long applicationId, Long candidateId,
                                         WithdrawApplicationRequest req)
            throws ResourceNotFoundException, ApplicationException {
        Application application = getApplicationEntity(applicationId);
        assertCandidate(application, candidateId);

        if (application.getStatus() == ApplicationStatus.WITHDRAWN) {
            throw new ApplicationException("Application is already withdrawn");
        }
        if (application.getStatus() == ApplicationStatus.HIRED) {
            throw new ApplicationException("Cannot withdraw an accepted offer");
        }

        ApplicationStatus oldStatus = application.getStatus();
        application.setStatus(ApplicationStatus.WITHDRAWN);
        application.setWithdrawnAt(LocalDateTime.now());
        application.setWithdrawnReason(req.getReason());
        application = applicationRepository.save(application);

        historyRepository.save(ApplicationStatusHistory.builder()
                .application(application)
                .fromStatus(oldStatus)
                .toStatus(ApplicationStatus.WITHDRAWN)
                .changedByUserId(candidateId)
                .note(req.getReason())
                .build());

        return buildFullResponse(application);
    }

    // ── Tracking flags ────────────────────────────────────────────────────────

    @Override
    @Transactional
    public ApplicationResponse markAsRead(Long applicationId, Long employerId)
            throws ResourceNotFoundException, ApplicationException {
        Application application = getApplicationEntity(applicationId);
        assertEmployer(application, employerId);
        application.setIsRead(true);
        return buildFullResponse(applicationRepository.save(application));
    }

    @Override
    @Transactional
    public ApplicationResponse toggleStar(Long applicationId, Long employerId)
            throws ResourceNotFoundException, ApplicationException {
        Application application = getApplicationEntity(applicationId);
        assertEmployer(application, employerId);
        application.setIsStarred(!application.getIsStarred());
        return buildFullResponse(applicationRepository.save(application));
    }

    // ── Delete ────────────────────────────────────────────────────────────────

    @Override
    @Transactional
    public void deleteApplication(Long applicationId, Long candidateId)
            throws ResourceNotFoundException, ApplicationException {
        Application application = getApplicationEntity(applicationId);
        assertCandidate(application, candidateId);
        applicationRepository.delete(application);
    }

    // ── Internal ──────────────────────────────────────────────────────────────

    @Override
    @Transactional(readOnly = true)
    public Application getApplicationEntity(Long id) throws ResourceNotFoundException {
        return applicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Application not found with id: " + id));
    }

    @Override
    @Transactional
    public void markScreeningsStaleForJob(Long jobId) {
        List<Long> applicationIds = applicationRepository.findByJobId(jobId)
                .stream().map(Application::getId).collect(Collectors.toList());
        if (applicationIds.isEmpty()) return;
        List<ApplicationScreening> screenings = screeningRepository.findByApplicationIdIn(applicationIds);
        screenings.forEach(s -> s.setIsStale(true));
        screeningRepository.saveAll(screenings);
    }

    @Override
    @Transactional
    public ApplicationResponse rescreenApplication(Long applicationId, Long employerId)
            throws ResourceNotFoundException, ApplicationException {
        Application application = getApplicationEntity(applicationId);
        assertEmployer(application, employerId);
        screeningService.screenNow(application);
        return buildFullResponse(getApplicationEntity(applicationId));
    }

    @Override
    @Transactional
    public ApplicationResponse rescreenApplicationWithFile(Long applicationId, Long employerId, MultipartFile file)
            throws ResourceNotFoundException, ApplicationException {
        if (file == null || file.isEmpty()) {
            throw new ApplicationException("Please upload a resume file to screen");
        }
        Application application = getApplicationEntity(applicationId);
        assertEmployer(application, employerId);
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new ApplicationException("Failed to read uploaded resume file");
        }
        screeningService.screenWithManualFile(application, file.getOriginalFilename(), bytes);
        return buildFullResponse(getApplicationEntity(applicationId));
    }

    @Override
    @Transactional(readOnly = true)
    public ResumeResponse getCandidateResume(Long applicationId, Long employerId)
            throws ResourceNotFoundException, ApplicationException {
        Application application = getApplicationEntity(applicationId);
        assertEmployer(application, employerId);
        return resumeClient.getResumeById(application.getResumeId(), application.getCandidateId());
    }

    @Override
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> getCandidateResumeFile(Long applicationId, Long employerId, boolean download)
            throws ResourceNotFoundException, ApplicationException {
        Application application = getApplicationEntity(applicationId);
        assertEmployer(application, employerId);
        ResumeResponse resume = resumeClient.getResumeById(application.getResumeId(), application.getCandidateId());
        if (resume.getUploadedFileUrl() == null || resume.getUploadedFileUrl().isBlank()) {
            throw new ResourceNotFoundException("No uploaded document found for this resume");
        }
        ResponseEntity<byte[]> fileResp = resumeClient.getResumeFile(
                application.getResumeId(), application.getCandidateId());
        byte[] bytes = fileResp != null ? fileResp.getBody() : null;
        if (bytes == null || bytes.length == 0) {
            throw new ResourceNotFoundException("Resume file content is unavailable");
        }
        MediaType contentType = (fileResp.getHeaders().getContentType() != null)
                ? fileResp.getHeaders().getContentType()
                : MediaType.APPLICATION_PDF;
        String fileName = (resume.getUploadedFileName() != null && !resume.getUploadedFileName().isBlank())
                ? resume.getUploadedFileName()
                : "candidate-resume.pdf";
        ContentDisposition disposition = (download ? ContentDisposition.attachment() : ContentDisposition.inline())
                .filename(fileName, StandardCharsets.UTF_8)
                .build();
        return ResponseEntity.ok()
                .contentType(contentType)
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .contentLength(bytes.length)
                .body(bytes);
    }

    @Override
    public List<ApplicationResponse> rescreenCompanyApplications(Long employerId)
            throws ResourceNotFoundException {
        Long companyId = companyClient.getMyCompany(employerId).getId();
        List<Application> apps = applicationRepository.findAll(
                ApplicationSpecification.forCompanyWithFilters(
                        companyId, null, null, null, null, null, null, null, null, null
                ),
                Sort.by(Sort.Direction.DESC, "appliedAt")
        );
        for (Application app : apps) {
            if (app.getStatus() == ApplicationStatus.WITHDRAWN) continue;
            try {
                screeningService.screenNow(app);
            } catch (Exception ignored) {
                // Keep batch resilient if one application fails
            }
        }
        return apps.stream()
                .map(a -> buildFullResponse(applicationRepository.findById(a.getId()).orElse(a)))
                .collect(Collectors.toList());
    }

    // ── Private utilities ─────────────────────────────────────────────────────

    private void assertEmployer(Application application, Long employerId) throws ApplicationException {
        if (!application.getEmployerId().equals(employerId)) {
            throw new ApplicationException("You are not the employer for this application");
        }
    }

    private void assertCandidate(Application application, Long candidateId) throws ApplicationException {
        if (!application.getCandidateId().equals(candidateId)) {
            throw new ApplicationException("You are not the owner of this application");
        }
    }

    private Sort buildSort(String sortBy) {
        if ("AI_SCORE_DESC".equals(sortBy)) {
            return Sort.by(Sort.Order.desc("aiScore").with(Sort.NullHandling.NULLS_LAST));
        } else if ("AI_SCORE_ASC".equals(sortBy)) {
            return Sort.by(Sort.Order.asc("aiScore").with(Sort.NullHandling.NULLS_LAST));
        }
        return Sort.by(Sort.Direction.DESC, "appliedAt");
    }

    private ApplicationResponse buildFullResponse(Application application) {
        List<ApplicationStatusHistory> history =
                historyRepository.findByApplicationIdOrderByChangedAtAsc(application.getId());

        List<ApplicationNote> notes =
                noteRepository.findByApplicationIdOrderByCreatedAtDesc(application.getId());
        JobSummaryResponse job = jobClient.getJobSummaryById(application.getJobId());
        CompanySummaryResponse company = companyClient.getCompanySummaryById(application.getCompanyId());
        UserResponse candidate = userClient.getUserById(application.getCandidateId());
        ApplicationScreening screening = screeningRepository.findByApplicationId(application.getId()).orElse(null);

        return ApplicationMapper.toResponse(application, history, notes, job, company, candidate, screening);
    }
}
