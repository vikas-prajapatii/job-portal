package com.noir.job.service;

import com.noir.job.common.dto.response.JobCategoryResponse;
import com.noir.job.dto.request.BulkJobCategoryRequest;
import com.noir.job.dto.request.JobCategoryRequest;
import com.noir.job.dto.response.BulkJobCategoryResponse;
import com.noir.job.entity.JobCategory;

import java.util.List;

public interface JobCategoryService {

    JobCategoryResponse createCategory(JobCategoryRequest req);

    BulkJobCategoryResponse createCategoriesBulk(BulkJobCategoryRequest req);

    List<JobCategoryResponse> getAllCategories();

    List<JobCategoryResponse> getRootCategories();

    JobCategoryResponse getCategoryById(Long id);

    JobCategoryResponse getCategoryBySlug(String slug);

    JobCategoryResponse updateCategory(Long id, JobCategoryRequest req);

    void deleteCategory(Long id);

    /** Used internally. */
    JobCategory getCategoryEntityById(Long id);
}
