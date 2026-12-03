package com.noir.job.repository;

import com.noir.job.entity.UploadedResumeFile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UploadedResumeFileRepository extends JpaRepository<UploadedResumeFile, Long> {

    Optional<UploadedResumeFile> findByResumeId(Long resumeId);

    void deleteByResumeId(Long resumeId);
}
