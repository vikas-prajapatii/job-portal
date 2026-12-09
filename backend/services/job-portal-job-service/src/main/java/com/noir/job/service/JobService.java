package com.noir.job.service;

import com.noir.job.common.dto.response.JobResponse;
import com.noir.job.common.dto.response.JobSummaryResponse;
import com.noir.job.dto.request.AiSearchRequest;
import com.noir.job.dto.request.BulkJobRequest;
import com.noir.job.dto.request.JobRequest;
import com.noir.job.dto.request.JobSearchRequest;
import com.noir.job.dto.response.BulkJobResponse;
import com.noir.job.entity.Job;

import java.util.List;

public interface JobService {

    JobResponse createJob(Long employerId, JobRequest req);


    BulkJobResponse createJobsBulk(Long employerId, BulkJobRequest req);

    JobResponse getJobById(Long id);

    JobSummaryResponse getJobSummaryById(Long id);

    List<JobResponse> getJobs(JobSearchRequest req);


    List<JobResponse> aiSearch(AiSearchRequest req);

    List<JobResponse> getJobsByCompany(Long companyId);

    List<JobResponse> getJobsByEmployer(Long employerId);

    List<JobResponse> getJobsByCategory(Long categoryId);

    JobResponse updateJob(Long jobId, Long employerId, JobRequest req);

    JobResponse publishJob(Long jobId, Long employerId);

    JobResponse closeJob(Long jobId, Long employerId);

    void deleteJob(Long jobId, Long employerId);

    void incrementViewCount(Long jobId);

    void incrementApplicationCount(Long jobId);

    List<JobResponse> getAllJobsAdmin();

    Job getJobEntityById(Long id);
}
