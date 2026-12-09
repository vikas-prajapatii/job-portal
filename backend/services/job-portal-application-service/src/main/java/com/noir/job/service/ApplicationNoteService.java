package com.noir.job.service;

import com.noir.job.common.dto.response.ApplicationNoteResponse;
import com.noir.job.dto.request.AddApplicationNoteRequest;

import java.util.List;

public interface ApplicationNoteService {

    ApplicationNoteResponse addNote(
            Long applicationId, Long employerId,
                                     AddApplicationNoteRequest req);

    List<ApplicationNoteResponse> getNotesByApplication(
            Long applicationId, Long employerId);

    void deleteNote(Long noteId, Long applicationId, Long employerId);
}
