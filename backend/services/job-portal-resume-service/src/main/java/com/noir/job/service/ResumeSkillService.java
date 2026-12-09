package com.noir.job.service;

import com.noir.job.common.dto.response.ResumeSkillResponse;
import com.noir.job.dto.request.AddResumeSkillRequest;

import java.util.List;

public interface ResumeSkillService {

    ResumeSkillResponse addSkill(Long resumeId, Long candidateId, AddResumeSkillRequest req);

    List<ResumeSkillResponse> getSkills(Long resumeId);

    ResumeSkillResponse updateSkill(Long skillId, Long resumeId, Long candidateId,
            AddResumeSkillRequest req);

    void deleteSkill(Long skillId, Long resumeId, Long candidateId);
}
