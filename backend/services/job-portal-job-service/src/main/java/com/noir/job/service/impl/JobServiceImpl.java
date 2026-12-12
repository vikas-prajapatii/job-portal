package com.noir.job.service.impl;

import com.noir.job.client.CompanyClient;
import com.noir.job.common.domain.JobStatus;
import com.noir.job.common.dto.response.CompanySummaryResponse;
import com.noir.job.dto.request.AiSearchRequest;
import com.noir.job.dto.request.BulkJobRequest;
import com.noir.job.common.dto.response.CompanyResponse;
import com.noir.job.common.dto.response.JobResponse;
import com.noir.job.common.dto.response.JobSummaryResponse;
import com.noir.job.common.exception.JobException;
import com.noir.job.common.exception.ResourceNotFoundException;
import com.noir.job.dto.request.JobRequest;
import com.noir.job.dto.request.JobSearchRequest;
import com.noir.job.dto.response.BulkJobFailure;
import com.noir.job.dto.response.BulkJobResponse;
import com.noir.job.entity.Job;
import com.noir.job.entity.JobCategory;
import com.noir.job.entity.JobSkill;
import com.noir.job.entity.JobTag;
import com.noir.job.entity.embeddable.JobLocation;
import com.noir.job.entity.embeddable.SalaryRange;
import com.noir.job.mapper.JobMapper;
import com.noir.job.repository.JobRepository;
import com.noir.job.repository.JobSpecification;
import com.noir.job.service.JobCategoryService;
import com.noir.job.service.JobService;
import com.noir.job.service.JobSkillService;
import com.noir.job.service.JobTagService;
import feign.FeignException;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import org.springframework.data.domain.Sort;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class JobServiceImpl implements JobService {

    private final JobRepository jobRepository;
    private final JobCategoryService categoryService;
    private final JobSkillService skillService;
    private final JobTagService tagService;
    private final CompanyClient companyClient;


    @Override
    @Transactional
    @CacheEvict(value = "jobs", allEntries = true)
    public JobResponse createJob(Long employerId, JobRequest req) {
        CompanyResponse company;
        try {
            company = companyClient.getMyCompany(employerId);
        } catch (FeignException.NotFound ex) {
            throw new JobException("No company profile found for your account. Please create your company profile first before posting a job.");
        } catch (FeignException ex) {
            throw new JobException("Unable to verify your company profile right now. Please try again.");
        }
        if (company == null || company.getId() == null) {
            throw new JobException("Please create your company profile first before posting a job.");
        }
        Long companyId = company.getId();

        JobCategory category = categoryService
                .getCategoryEntityById(req.getCategoryId());

        Set<JobSkill> skills = req.getSkillIds() != null
                ? skillService.getSkillEntitiesByIds(req.getSkillIds())
                : Collections.emptySet();

        Set<JobTag> tags = req.getTagIds() != null
                ? tagService.getTagEntitiesByIds(req.getTagIds())
                : Collections.emptySet();

        Job job = Job.builder()
                .title(req.getTitle())
                .description(req.getDescription())
                .requirements(req.getRequirements())
                .responsibilities(req.getResponsibilities())
                .benefits(req.getBenefits())
                .companyId(companyId)
                .employerId(employerId)
                .category(category)
                .skills(skills)
                .tags(tags)
                .location(buildLocation(req))
                .salaryRange(buildSalaryRange(req))
                .jobType(req.getJobType())
                .workMode(req.getWorkMode())
                .experienceLevel(req.getExperienceLevel())
                .openings(req.getOpenings() != null ? req.getOpenings() : 1)
                .applicationDeadline(req.getApplicationDeadline())
                .expiresAt(req.getExpiresAt())
                .build();



        return convertToResponse(jobRepository.save(job));
    }

    @Override
    public BulkJobResponse createJobsBulk(Long employerId, BulkJobRequest req) {
        List<JobResponse>   succeeded = new ArrayList<>();
        List<BulkJobFailure> failed   = new ArrayList<>();

        List<JobRequest> jobs = req.getJobs();
        for (int i = 0; i < jobs.size(); i++) {
            JobRequest jobReq = jobs.get(i);
            try {
                succeeded.add(createJob(employerId, jobReq));
            } catch (Exception e) {
                failed.add(BulkJobFailure.builder()
                        .index(i)
                        .title(jobReq.getTitle())
                        .error(e.getMessage())
                        .build());
            }
        }

        return BulkJobResponse.builder()
                .totalRequested(jobs.size())
                .totalSucceeded(succeeded.size())
                .totalFailed(failed.size())
                .succeeded(succeeded)
                .failed(failed)
                .build();
    }

    // ── Read ──────────────────────────────────────────────────────────────────

    @Override
    @Transactional(readOnly = true)
    public JobResponse getJobById(Long id) {
        return convertToResponse(getJobEntityById(id));
    }

    @Override
    @Transactional(readOnly = true)
    public JobSummaryResponse getJobSummaryById(Long id) {
        return JobMapper.toSummaryResponse(getJobEntityById(id));
    }

    @Override
    @Transactional(readOnly = true)
    @Cacheable(value = "jobs")
    public List<JobResponse> getJobs(JobSearchRequest req) {
        List<Job> jobs = jobRepository.findAll(
                JobSpecification.build(req),
                Sort.by(Sort.Direction.DESC, "createdAt")
        );
        return convertToResponseList(jobs);
    }

    @Override
    public List<JobResponse> aiSearch(AiSearchRequest req) {
        throw new JobException("AI search is not yet implemented");
    }

    @Override
    @Transactional(readOnly = true)
    public List<JobResponse> getJobsByCompany(Long companyId) {
        return convertToResponseList(jobRepository.findByCompanyIdAndActiveTrue(companyId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<JobResponse> getJobsByEmployer(Long employerId) {
        return convertToResponseList(jobRepository.findByEmployerId(employerId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<JobResponse> getJobsByCategory(Long categoryId) {
        return convertToResponseList(jobRepository.findByCategory_Id(categoryId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<JobResponse> getAllJobsAdmin() {
        return convertToResponseList(jobRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt")));
    }

    // ── Update ────────────────────────────────────────────────────────────────

    @Override
    @Transactional
    @CacheEvict(value = "jobs", allEntries = true)
    public JobResponse updateJob(Long jobId, Long employerId, JobRequest req) {
        Job job = getJobEntityById(jobId);
        assertEmployer(job, employerId);

        JobCategory category = categoryService.getCategoryEntityById(req.getCategoryId());
        Set<JobSkill> skills = req.getSkillIds() != null
                ? skillService.getSkillEntitiesByIds(req.getSkillIds())
                : Collections.emptySet();
        Set<JobTag> tags = req.getTagIds() != null
                ? tagService.getTagEntitiesByIds(req.getTagIds())
                : Collections.emptySet();

        job.setTitle(req.getTitle());
        job.setDescription(req.getDescription());
        job.setRequirements(req.getRequirements());
        job.setResponsibilities(req.getResponsibilities());
        job.setBenefits(req.getBenefits());
        job.setCategory(category);
        job.setSkills(skills);
        job.setTags(tags);
        job.setLocation(buildLocation(req));
        job.setSalaryRange(buildSalaryRange(req));
        job.setJobType(req.getJobType());
        job.setWorkMode(req.getWorkMode());
        job.setExperienceLevel(req.getExperienceLevel());
        job.setOpenings(req.getOpenings() != null ? req.getOpenings() : job.getOpenings());
        job.setApplicationDeadline(req.getApplicationDeadline());
        job.setExpiresAt(req.getExpiresAt());

        return convertToResponse(jobRepository.save(job));
    }

    // ── Status transitions ────────────────────────────────────────────────────

    @Override
    @Transactional
    @CacheEvict(value = "jobs", allEntries = true)
    public JobResponse publishJob(Long jobId, Long employerId) {
        Job job = getJobEntityById(jobId);
        assertEmployer(job, employerId);
        if (job.getStatus() == JobStatus.CLOSED || job.getStatus() == JobStatus.EXPIRED) {
            throw new JobException("Cannot publish a job with status: " + job.getStatus());
        }
        job.setStatus(JobStatus.OPEN);
        job.setPublishedAt(LocalDateTime.now());
        job.setActive(true);
        return convertToResponse(jobRepository.save(job));
    }

    @Override
    @Transactional
    @CacheEvict(value = "jobs", allEntries = true)
    public JobResponse closeJob(Long jobId, Long employerId) {
        Job job = getJobEntityById(jobId);
        assertEmployer(job, employerId);
        job.setStatus(JobStatus.CLOSED);
        job.setClosedAt(LocalDateTime.now());
        job.setActive(false);
        return convertToResponse(jobRepository.save(job));
    }

    // ── Delete ────────────────────────────────────────────────────────────────

    @Override
    @Transactional
    @CacheEvict(value = "jobs", allEntries = true)
    public void deleteJob(Long jobId, Long employerId) {
        Job job = getJobEntityById(jobId);
        assertEmployer(job, employerId);
        jobRepository.delete(job);
    }

    // ── Analytics ─────────────────────────────────────────────────────────────

    @Override
    @Transactional
    public void incrementViewCount(Long jobId) {
        Job job = getJobEntityById(jobId);
        job.setViewCount(job.getViewCount() + 1);
        jobRepository.save(job);
    }

    @Override
    @Transactional
    public void incrementApplicationCount(Long jobId) {
        Job job = getJobEntityById(jobId);
        job.setApplicationCount(job.getApplicationCount() + 1);
        jobRepository.save(job);
    }

    // ── Internal ──────────────────────────────────────────────────────────────

    @Override
    @Transactional(readOnly = true)
    public Job getJobEntityById(Long id) {
        return jobRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Job not found with id: " + id));
    }

    // ── Private utilities ─────────────────────────────────────────────────────

    private void assertEmployer(Job job, Long employerId) {
        if (!job.getEmployerId().equals(employerId)) {
            throw new JobException("You are not the employer who posted this job");
        }
    }

    private JobLocation buildLocation(JobRequest req) {
        return JobLocation.builder()
                .address(req.getAddress())
                .city(req.getCity())
                .state(req.getState())
                .country(req.getCountry())
                .zipCode(req.getZipCode())
                .build();
    }

    private SalaryRange buildSalaryRange(JobRequest req) {
        return SalaryRange.builder()
                .minSalary(req.getMinSalary())
                .maxSalary(req.getMaxSalary())
                .currency(req.getCurrency())
                .period(req.getSalaryPeriod())
                .negotiable(req.getSalaryNegotiable())
                .disclosed(req.getSalaryDisclosed())
                .build();
    }

    private List<JobResponse> convertToResponseList(List<Job> jobs) {
        if (jobs == null || jobs.isEmpty()) {
            return Collections.emptyList();
        }
        Set<Long> companyIds = jobs.stream()
                .map(Job::getCompanyId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Long, CompanySummaryResponse> companyMap = new HashMap<>();
        for (Long companyId : companyIds) {
            companyMap.put(companyId, fetchCompanySummarySafely(companyId));
        }

        return jobs.stream()
                .map(job -> JobMapper.toResponse(job, companyMap.get(job.getCompanyId())))
                .collect(Collectors.toList());
    }

    private CompanySummaryResponse fetchCompanySummarySafely(Long companyId) {
        if (companyId == null) {
            return null;
        }
        try {
            return companyClient.getCompanySummaryById(companyId);
        } catch (FeignException ex) {
            return null;
        }
    }

    private JobResponse convertToResponse(Job job) {
        return JobMapper.toResponse(job, fetchCompanySummarySafely(job.getCompanyId()));
    }
}
