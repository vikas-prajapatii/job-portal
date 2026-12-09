package com.noir.job.service;

import com.noir.job.common.dto.response.ApplicationResponse;
import com.noir.job.common.dto.response.ResumeResponse;
import com.noir.job.dto.request.CompanyApplicationFilterRequest;
import com.noir.job.dto.request.CreateApplicationRequest;
import com.noir.job.dto.request.UpdateApplicationStatusRequest;
import com.noir.job.dto.request.WithdrawApplicationRequest;
import com.noir.job.entity.Application;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface ApplicationService {

    ApplicationResponse createApplication(Long candidateId,
                                          CreateApplicationRequest req);

    ApplicationResponse getApplicationById(Long id);

    List<ApplicationResponse> getMyApplications(Long candidateId);

    List<ApplicationResponse> getApplicationsForJob(Long jobId);

    List<ApplicationResponse> getApplicationsForCompany(Long companyId,
                                                         CompanyApplicationFilterRequest filter);

    ApplicationResponse updateStatus(Long applicationId,
                                     Long employerId,
                                      UpdateApplicationStatusRequest req);

    ApplicationResponse withdraw(Long applicationId, Long candidateId,
                                  WithdrawApplicationRequest req);

    ApplicationResponse markAsRead(Long applicationId, Long employerId);

    ApplicationResponse toggleStar(Long applicationId, Long employerId);

    void deleteApplication(Long applicationId, Long candidateId);

    /** Used internally by interview/note services. */
    Application getApplicationEntity(Long id);

    /** Called by job-service after a job's requirements are edited — marks all existing scores as stale. */
    void markScreeningsStaleForJob(Long jobId);

    /** Employer: re-run AI screening for a single application. */
    ApplicationResponse rescreenApplication(Long applicationId, Long employerId);

    /** Employer: re-run AI screening for an application using a manually uploaded resume file. */
    ApplicationResponse rescreenApplicationWithFile(Long applicationId, Long employerId, MultipartFile file);

    /** Employer: view candidate's structured/uploaded resume metadata for an application. */
    ResumeResponse getCandidateResume(Long applicationId, Long employerId);

    /** Employer: stream or download the candidate's uploaded resume file for an application. */
    ResponseEntity<byte[]> getCandidateResumeFile(Long applicationId, Long employerId, boolean download);

    /** Employer: re-run AI screening across all active company applications. */
    List<ApplicationResponse> rescreenCompanyApplications(Long employerId);
}
