package com.noir.job.service;

import com.noir.job.common.domain.ResumeVisibility;
import com.noir.job.dto.request.CreateResumeRequest;
import com.noir.job.dto.request.UpdatePersonalInfoRequest;
import com.noir.job.dto.request.UpdateResumeRequest;
import com.noir.job.dto.response.ResumeResponse;
import com.noir.job.entity.Resume;
import com.noir.job.entity.UploadedResumeFile;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface ResumeService {

    ResumeResponse createResume(Long candidateId, CreateResumeRequest req);

    ResumeResponse uploadResume(Long candidateId, MultipartFile file, String title,
                                ResumeVisibility visibility, Boolean isDefault);

    UploadedResumeFile getResumeFile(Long resumeId, Long requesterId);

    ResumeResponse getResumeById(Long resumeId, Long candidateId);

    List<ResumeResponse> getMyResumes(Long candidateId);

    ResumeResponse updatePersonalInfo(
            Long resumeId, Long candidateId,
            UpdatePersonalInfoRequest req);

    ResumeResponse updateSummary(Long resumeId, Long candidateId,
                                 String summary);

    ResumeResponse updateResume(Long resumeId, Long candidateId, UpdateResumeRequest req);

    ResumeResponse setDefaultResume(Long resumeId, Long candidateId);

    void deleteResume(Long resumeId, Long candidateId);

    Resume getResumeEntity(Long resumeId);
}
