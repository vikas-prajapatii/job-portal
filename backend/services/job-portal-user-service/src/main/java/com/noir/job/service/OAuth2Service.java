package com.noir.job.service;

import com.noir.job.entity.User;
import com.noir.job.common.domain.AuthProvider;
import com.noir.job.common.domain.Role;
import com.noir.job.common.domain.UserStatus;
import com.noir.job.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class OAuth2Service {

    private final UserRepository userRepository;

    @Transactional
    public User saveOrUpdate(OAuth2User oauthUser, Role requestedRole) {
        String rawEmail = oauthUser.getAttribute("email");
        String email = rawEmail == null ? null : rawEmail.trim().toLowerCase();
        String name = oauthUser.getAttribute("name");
        String sub = oauthUser.getAttribute("sub");
        String picture = oauthUser.getAttribute("picture");
        Boolean emailVerified = oauthUser.getAttribute("email_verified");
        boolean isEmailVerified = emailVerified == null || Boolean.TRUE.equals(emailVerified);

        User existingUser = userRepository.findByEmail(email);
        if (existingUser != null) {
            existingUser.setGoogleId(sub);
            existingUser.setAuthProvider(AuthProvider.GOOGLE);
            if (existingUser.getProfileImage() == null && picture != null) {
                existingUser.setProfileImage(picture);
            }
            if (isEmailVerified && existingUser.getStatus() != UserStatus.SUSPENDED
                    && existingUser.getStatus() != UserStatus.DELETED) {
                existingUser.setVerified(true);
                existingUser.setStatus(UserStatus.ACTIVE);
            }
            existingUser.setLastLogin(LocalDateTime.now());
            return userRepository.save(existingUser);
        }

        Role targetRole = (requestedRole == Role.ROLE_EMPLOYER)
                ? Role.ROLE_EMPLOYER
                : Role.ROLE_JOB_SEEKER;

        User user = new User();
        user.setEmail(email);
        user.setFullName(name != null ? name : "Google User");
        user.setProfileImage(picture);
        user.setAuthProvider(AuthProvider.GOOGLE);
        user.setGoogleId(sub);
        user.setVerified(isEmailVerified);
        user.setStatus(isEmailVerified ? UserStatus.ACTIVE : UserStatus.INACTIVE);
        user.setRole(targetRole);
        user.setLastLogin(LocalDateTime.now());

        return userRepository.save(user);
    }
}
