package com.noir.job.dto.request;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ResumeExtractBytesRequest {

    private String fileName;
    private String contentBase64;
}
