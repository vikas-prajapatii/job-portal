package com.noir.job.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class ResumeExtractBytesRequest {

    private String fileName;

    @NotBlank(message = "File content is required")
    private String contentBase64;
}
