package com.noir.job.service.impl;

import com.noir.job.common.domain.ResumeTemplate;
import com.noir.job.common.domain.ResumeVisibility;
import com.noir.job.common.exception.ResourceNotFoundException;
import com.noir.job.dto.request.CreateResumeRequest;
import com.noir.job.dto.request.UpdatePersonalInfoRequest;
import com.noir.job.dto.request.UpdateResumeRequest;
import com.noir.job.dto.response.ResumeResponse;
import com.noir.job.entity.*;
import com.noir.job.entity.embeddable.PersonalInfo;
import com.noir.job.exception.ResumeException;
import com.noir.job.mapper.ResumeMapper;
import com.noir.job.repository.*;
import com.noir.job.service.ResumeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Paths;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class ResumeServiceImpl implements ResumeService {

    private static final long MAX_FILE_SIZE_BYTES = 10L * 1024 * 1024;
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("pdf", "doc", "docx");

    private final ResumeRepository resumeRepository;
    private final UploadedResumeFileRepository uploadedResumeFileRepository;
    private final WorkExperienceRepository workExperienceRepository;
    private final EducationRepository educationRepository;
    private final ResumeSkillRepository skillRepository;
    private final ProjectRepository projectRepository;
    private final CertificationRepository certificationRepository;
    private final AwardRepository awardRepository;
    private final LanguageRepository languageRepository;

    @Override
    @Transactional
    public ResumeResponse createResume(Long candidateId, CreateResumeRequest req) {
        clearDefaultIfRequested(candidateId, req.getIsDefault());

        Resume resume = Resume.builder()
                .candidateId(candidateId)
                .title(req.getTitle())
                .template(req.getTemplate())
                .visibility(req.getVisibility())
                .isDefault(Boolean.TRUE.equals(req.getIsDefault()))
                .build();

        resume = resumeRepository.save(resume);
        return buildFullResponse(resume);
    }

    @Override
    @Transactional
    public ResumeResponse uploadResume(Long candidateId, MultipartFile file, String title,
                                       ResumeVisibility visibility, Boolean isDefault) {
        if (file == null || file.isEmpty()) {
            throw new ResumeException("Please select a resume file to upload");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new ResumeException("Resume file must not exceed 10 MB");
        }

        String rawName = file.getOriginalFilename();
        String cleanFileName = (rawName != null && !rawName.isBlank())
                ? Paths.get(rawName).getFileName().toString()
                : "resume.pdf";
        String ext = extractExtension(cleanFileName);
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new ResumeException("Only PDF, DOC, and DOCX files are supported");
        }

        clearDefaultIfRequested(candidateId, isDefault);

        String resolvedTitle = resolveTitle(title, cleanFileName);
        ResumeVisibility resolvedVisibility = visibility != null ? visibility : ResumeVisibility.PRIVATE;

        Resume resume = Resume.builder()
                .candidateId(candidateId)
                .title(resolvedTitle)
                .template(ResumeTemplate.PROFESSIONAL)
                .visibility(resolvedVisibility)
                .isDefault(Boolean.TRUE.equals(isDefault))
                .uploadedFileName(cleanFileName)
                .completionScore(100)
                .build();

        resume = resumeRepository.save(resume);
        resume.setUploadedFileUrl("/api/resumes/" + resume.getId() + "/file");
        resume = resumeRepository.save(resume);

        String contentType = (file.getContentType() != null && !file.getContentType().isBlank())
                ? file.getContentType()
                : resolveContentType(ext);

        try {
            UploadedResumeFile storedFile = UploadedResumeFile.builder()
                    .resumeId(resume.getId())
                    .fileName(cleanFileName)
                    .contentType(contentType)
                    .fileSize(file.getSize())
                    .data(file.getBytes())
                    .build();
            uploadedResumeFileRepository.save(storedFile);
        } catch (IOException ex) {
            throw new ResumeException("Failed to read uploaded resume file", HttpStatus.INTERNAL_SERVER_ERROR);
        }

        return buildFullResponse(resume);
    }

    @Override
    @Transactional(readOnly = true)
    public UploadedResumeFile getResumeFile(Long resumeId, Long requesterId) throws ResourceNotFoundException {
        Resume resume = getResumeEntity(resumeId);
        if (!Boolean.TRUE.equals(resume.getActive())) {
            throw new ResourceNotFoundException("Resume not found with id: " + resumeId);
        }
        if (resume.getVisibility() == ResumeVisibility.PRIVATE) {
            assertOwner(resume, requesterId);
        }
        return uploadedResumeFileRepository.findByResumeId(resumeId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Uploaded file not found for resume id: " + resumeId));
    }

    private void clearDefaultIfRequested(Long candidateId, Boolean isDefault) {
        if (Boolean.TRUE.equals(isDefault)) {
            resumeRepository.findByCandidateIdAndIsDefaultTrue(candidateId)
                    .ifPresent(existing -> {
                        existing.setIsDefault(false);
                        resumeRepository.save(existing);
                    });
        }
    }

    private String extractExtension(String fileName) {
        int dotIdx = fileName.lastIndexOf('.');
        if (dotIdx < 0 || dotIdx == fileName.length() - 1) return "";
        return fileName.substring(dotIdx + 1).toLowerCase(Locale.ROOT);
    }

    private String resolveTitle(String title, String cleanFileName) {
        if (title != null && !title.isBlank()) {
            String trimmed = title.trim();
            return trimmed.length() > 150 ? trimmed.substring(0, 150) : trimmed;
        }
        int dotIdx = cleanFileName.lastIndexOf('.');
        String base = dotIdx > 0 ? cleanFileName.substring(0, dotIdx) : cleanFileName;
        String trimmed = base.trim();
        if (trimmed.isEmpty()) return "Uploaded Resume";
        return trimmed.length() > 150 ? trimmed.substring(0, 150) : trimmed;
    }

    private String resolveContentType(String ext) {
        return switch (ext) {
            case "pdf" -> "application/pdf";
            case "doc" -> "application/msword";
            case "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            default -> "application/octet-stream";
        };
    }

    @Override
    @Transactional(readOnly = true)
    public ResumeResponse getResumeById(Long resumeId, Long candidateId) throws ResourceNotFoundException {
        Resume resume = getResumeEntity(resumeId);
        assertOwner(resume, candidateId);
        return buildFullResponse(resume);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ResumeResponse> getMyResumes(Long candidateId) {
        return resumeRepository.findByCandidateIdAndActiveTrue(candidateId)
                .stream()
                .map(this::buildFullResponse)
                .toList();
    }

    @Override
    @Transactional
    public ResumeResponse updatePersonalInfo(Long resumeId, Long candidateId,
            UpdatePersonalInfoRequest req) throws ResourceNotFoundException {
        Resume resume = getResumeEntity(resumeId);
        assertOwner(resume, candidateId);

        PersonalInfo info = resume.getPersonalInfo();
        if (info == null) info = new PersonalInfo();

        if (req.getFirstName() != null)
            info.setFirstName(req.getFirstName());
        if (req.getLastName() != null) info.setLastName(req.getLastName());
        if (req.getHeadline() != null) info.setHeadline(req.getHeadline());
        if (req.getEmail() != null) info.setEmail(req.getEmail());
        if (req.getPhone() != null) info.setPhone(req.getPhone());
        if (req.getCity() != null) info.setCity(req.getCity());
        if (req.getCountry() != null) info.setCountry(req.getCountry());
        if (req.getLinkedinUrl() != null) info.setLinkedinUrl(req.getLinkedinUrl());
        if (req.getGithubUrl() != null) info.setGithubUrl(req.getGithubUrl());
        if (req.getPortfolioUrl() != null) info.setPortfolioUrl(req.getPortfolioUrl());
        if (req.getWebsiteUrl() != null) info.setWebsiteUrl(req.getWebsiteUrl());
        if (req.getProfileImage() != null) info.setProfileImage(req.getProfileImage());

        resume.setPersonalInfo(info);
        resume = resumeRepository.save(resume);
        return buildFullResponse(resume);
    }

    @Override
    @Transactional
    public ResumeResponse updateSummary(Long resumeId, Long candidateId, String summary)
            throws ResourceNotFoundException {
        Resume resume = getResumeEntity(resumeId);
        assertOwner(resume, candidateId);
        resume.setSummary(summary);
        resume = resumeRepository.save(resume);
        return buildFullResponse(resume);
    }

    @Override
    @Transactional
    public ResumeResponse updateResume(Long resumeId, Long candidateId, UpdateResumeRequest req)
            throws ResourceNotFoundException {
        Resume resume = getResumeEntity(resumeId);
        assertOwner(resume, candidateId);
        if (req.getTitle() != null)      resume.setTitle(req.getTitle());
        if (req.getTemplate() != null)   resume.setTemplate(req.getTemplate());
        if (req.getVisibility() != null) resume.setVisibility(req.getVisibility());
        resume = resumeRepository.save(resume);
        return buildFullResponse(resume);
    }

    @Override
    @Transactional
    public ResumeResponse setDefaultResume(Long resumeId, Long candidateId)
            throws ResourceNotFoundException {
        Resume resume = getResumeEntity(resumeId);
        assertOwner(resume, candidateId);

        // Clear existing default
        resumeRepository.findByCandidateIdAndIsDefaultTrue(candidateId)
                .ifPresent(existing -> {
                    if (!existing.getId().equals(resumeId)) {
                        existing.setIsDefault(false);
                        resumeRepository.save(existing);
                    }
                });

        resume.setIsDefault(true);
        resume = resumeRepository.save(resume);
        return buildFullResponse(resume);
    }

    @Override
    @Transactional
    public void deleteResume(Long resumeId, Long candidateId) throws ResourceNotFoundException {
        Resume resume = getResumeEntity(resumeId);
        assertOwner(resume, candidateId);
        resume.setActive(false);
        resumeRepository.save(resume);
    }

    @Override
    @Transactional(readOnly = true)
    public Resume getResumeEntity(Long resumeId) throws ResourceNotFoundException {
        return resumeRepository.findById(resumeId)
                .orElseThrow(() -> new ResourceNotFoundException("Resume not found with id: " + resumeId));
    }

    private void assertOwner(Resume resume, Long candidateId) throws ResourceNotFoundException {
        if (!resume.getCandidateId().equals(candidateId)) {
            throw new ResourceNotFoundException("Resume not found with id: " + resume.getId());
        }
    }

    private ResumeResponse buildFullResponse(Resume resume) {
        List<WorkExperience> workExperiences = workExperienceRepository
                .findByResume_IdOrderByDisplayOrderAsc(resume.getId());
        List<Education> educations = educationRepository
                .findByResume_IdOrderByDisplayOrderAsc(resume.getId());
        List<ResumeSkill> skills = skillRepository
                .findByResume_IdOrderByDisplayOrderAsc(resume.getId());
        List<Project> projects = projectRepository
                .findByResume_IdOrderByDisplayOrderAsc(resume.getId());
        List<Certification> certifications = certificationRepository
                .findByResume_IdOrderByDisplayOrderAsc(resume.getId());
        List<Award> awards = awardRepository
                .findByResume_IdOrderByDisplayOrderAsc(resume.getId());
        List<Language> languages = languageRepository
                .findByResume_IdOrderByDisplayOrderAsc(resume.getId());

        int score = computeCompletionScore(
                resume, workExperiences, educations, skills, projects, certifications);
        if (!Integer.valueOf(score).equals(resume.getCompletionScore())) {
            resume.setCompletionScore(score);
            resumeRepository.save(resume);
        }

        return ResumeMapper.toResponse(resume, workExperiences, educations, skills,
                projects, certifications, awards, languages);
    }

    private int computeCompletionScore(Resume resume,
                                       List<WorkExperience> workExperiences,
                                       List<Education> educations,
                                       List<ResumeSkill> skills,
                                       List<Project> projects,
                                       List<Certification> certifications) {
        if ((resume.getUploadedFileUrl() != null && !resume.getUploadedFileUrl().isBlank())
                || (resume.getUploadedFileName() != null && !resume.getUploadedFileName().isBlank())) {
            return 100;
        }
        int score = 0;
        PersonalInfo pi = resume.getPersonalInfo();
        if (pi != null) {
            if ((pi.getFirstName() != null && !pi.getFirstName().isBlank())
                    || (pi.getLastName() != null && !pi.getLastName().isBlank())) score += 10;
            if (pi.getEmail() != null && !pi.getEmail().isBlank()) score += 5;
            if (pi.getHeadline() != null && !pi.getHeadline().isBlank()) score += 5;
        }
        if (resume.getSummary() != null && !resume.getSummary().isBlank()) score += 15;
        if (workExperiences != null && !workExperiences.isEmpty()) score += 20;
        if (educations != null && !educations.isEmpty()) score += 15;
        if (skills != null && skills.size() >= 2) score += 15;
        if (projects != null && !projects.isEmpty()) score += 10;
        if (certifications != null && !certifications.isEmpty()) score += 5;
        return Math.min(score, 100);
    }
}
