package com.noir.job.service;

import com.noir.job.common.domain.CompanyStatus;
import com.noir.job.common.domain.CompanyType;
import com.noir.job.common.domain.IndustryType;
import com.noir.job.common.dto.response.CompanyResponse;
import com.noir.job.common.dto.response.CompanySummaryResponse;
import com.noir.job.dto.request.CompanyRequest;
import com.noir.job.entity.Company;

import java.util.List;

public interface CompanyService {

    CompanyResponse createCompany(Long ownerId, CompanyRequest req);

    CompanyResponse getCompanyById(Long id);

    CompanySummaryResponse getCompanySummaryById(Long id);

    CompanyResponse getMyCompany(Long ownerId);

    List<CompanyResponse> getAllCompanies(
            CompanyType companyType,
            IndustryType industryType,
            CompanyStatus status);

    CompanyResponse updateCompany(Long companyId,
                                  Long ownerId, CompanyRequest req);

    CompanyResponse verifyCompany(Long companyId);

    CompanyResponse deactivateCompany(Long companyId);

    void deleteCompany(Long companyId, Long ownerId);

    /** Used internally by other services (e.g. location service). */
    Company getCompanyEntityById(Long id);
    
}
