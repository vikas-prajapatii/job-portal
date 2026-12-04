package com.noir.job.service.impl;

import com.noir.job.common.domain.Role;
import com.noir.job.common.domain.UserStatus;
import com.noir.job.common.dto.response.UserResponse;
import com.noir.job.common.exception.UserException;
import com.noir.job.dto.request.UpdateUserRequest;
import com.noir.job.entity.User;
import com.noir.job.exception.UserNotFoundException;
import com.noir.job.mapper.UserMapper;
import com.noir.job.repository.UserRepository;
import com.noir.job.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;

    @Override
    public User getUserByEmail(String email) throws UserException {
        User user = userRepository.findByEmail(email);
        if (user == null || user.getStatus() == UserStatus.DELETED) {
            throw new UserNotFoundException("User doesn't exist");
        }
        return user;
    }

    @Override
    public User getUserById(Long id) throws UserException {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new UserNotFoundException("User doesn't exist"));
        if (user.getStatus() == UserStatus.DELETED) {
            throw new UserNotFoundException("User doesn't exist");
        }
        return user;
    }

    @Override
    public List<User> getUsersByRole(Role role) throws UserException {
        return userRepository.findByRole(role);
    }

    @Override
    public List<User> getAllUsers() throws UserException {
        return userRepository.findAll();
    }

    @Override
    @Transactional
    public UserResponse updateProfile(String email, UpdateUserRequest req) throws UserException {
        User user = getUserByEmail(email);
        user.setFullName(req.getFullName());
        if (req.getPhone() != null) {
            user.setPhone(req.getPhone());
        }
        if (req.getProfileImage() != null) {
            user.setProfileImage(req.getProfileImage());
        }
        return UserMapper.toDTO(userRepository.save(user));
    }

    // ── Admin actions ──────────────────────────────────────────────────────────

    @Override
    @Transactional
    public UserResponse suspendUser(Long id) throws UserException {
        User user = getUserById(id);
        user.setStatus(UserStatus.SUSPENDED);
        user.setSuspendedAt(LocalDateTime.now());
        return UserMapper.toDTO(userRepository.save(user));
    }

    @Override
    @Transactional
    public UserResponse activateUser(Long id) throws UserException {
        User user = getUserById(id);
        user.setStatus(UserStatus.ACTIVE);
        user.setSuspendedAt(null);
        return UserMapper.toDTO(userRepository.save(user));
    }

    @Override
    @Transactional
    public UserResponse deleteUser(Long id) throws UserException {
        User user = getUserById(id);
        user.setStatus(UserStatus.DELETED);
        user.setDeletedAt(LocalDateTime.now());
        return UserMapper.toDTO(userRepository.save(user));
    }

    @Override
    @Transactional
    public UserResponse changeUserRole(Long id, Role role) throws UserException {
        User user = getUserById(id);
        user.setRole(role);
        return UserMapper.toDTO(userRepository.save(user));
    }
}
