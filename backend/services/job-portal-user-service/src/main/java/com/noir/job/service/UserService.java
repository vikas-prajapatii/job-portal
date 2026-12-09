package com.noir.job.service;

import com.noir.job.common.domain.Role;
import com.noir.job.common.dto.response.UserResponse;
import com.noir.job.dto.request.UpdateUserRequest;
import com.noir.job.entity.User;

import java.util.List;

public interface UserService {

    User getUserByEmail(String email);

    User getUserById(Long id);

    List<User> getUsersByRole(Role role);

    List<User> getAllUsers();

    UserResponse updateProfile(String email, UpdateUserRequest req);

    // ── Admin actions ──────────────────────────────────────────────────────────
    UserResponse suspendUser(Long id);

    UserResponse activateUser(Long id);

    UserResponse deleteUser(Long id);

    UserResponse changeUserRole(Long id, Role role);
}
