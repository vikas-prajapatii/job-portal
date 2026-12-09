package com.noir.job.service;

import com.noir.job.common.dto.response.LanguageResponse;
import com.noir.job.dto.request.AddLanguageRequest;

import java.util.List;

public interface LanguageService {

    LanguageResponse addLanguage(Long resumeId, Long candidateId, AddLanguageRequest req);

    List<LanguageResponse> getLanguages(Long resumeId);

    LanguageResponse updateLanguage(Long languageId, Long resumeId, Long candidateId,
            AddLanguageRequest req);

    void deleteLanguage(Long languageId, Long resumeId, Long candidateId);
}
