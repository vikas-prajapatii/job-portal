package com.noir.job.service;

import com.noir.job.common.dto.response.WorkExperienceResponse;
import com.noir.job.dto.request.AddWorkExperienceRequest;

import java.util.List;

public interface WorkExperienceService {

    WorkExperienceResponse addWorkExperience(Long resumeId,
                                             Long candidateId,
                                             AddWorkExperienceRequest req);

    List<WorkExperienceResponse> getWorkExperiences(Long resumeId);

    WorkExperienceResponse updateWorkExperience(
            Long experienceId, Long resumeId, Long candidateId,
            AddWorkExperienceRequest req);

    void deleteWorkExperience(Long experienceId, Long resumeId,
                              Long candidateId);
}
