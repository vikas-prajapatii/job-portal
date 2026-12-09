package com.noir.job.service;

import com.noir.job.common.dto.response.AwardResponse;
import com.noir.job.dto.request.AddAwardRequest;

import java.util.List;

public interface AwardService {

    AwardResponse addAward(Long resumeId, Long candidateId, AddAwardRequest req);

    List<AwardResponse> getAwards(Long resumeId);

    AwardResponse updateAward(Long awardId, Long resumeId, Long candidateId, AddAwardRequest req);

    void deleteAward(Long awardId, Long resumeId, Long candidateId);
}
