package com.noir.job.service;

import com.noir.job.common.dto.response.JobTagResponse;
import com.noir.job.dto.request.BulkJobTagRequest;
import com.noir.job.dto.request.JobTagRequest;
import com.noir.job.dto.response.BulkJobTagResponse;
import com.noir.job.entity.JobTag;

import java.util.List;
import java.util.Set;

public interface JobTagService {

    JobTagResponse createTag(JobTagRequest req);

    BulkJobTagResponse createTagsBulk(BulkJobTagRequest req);

    List<JobTagResponse> getAllTags();

    List<JobTagResponse> searchTags(String keyword);

    JobTagResponse getTagById(Long id);

    JobTagResponse updateTag(Long id, JobTagRequest req);

    void deleteTag(Long id);

    /** Used internally to load tags by IDs for job creation. */
    Set<JobTag> getTagEntitiesByIds(Set<Long> ids);
}
