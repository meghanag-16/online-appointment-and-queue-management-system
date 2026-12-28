package com.mediqueue.security;

import com.mediqueue.entity.enums.AccountStatus;
import com.mediqueue.entity.enums.UserRole;

/** The few account columns checked on every request, read without loading the whole user. */
public record AccountSnapshot(
        String userId,
        String username,
        UserRole role,
        AccountStatus status,
        boolean mustChangePassword) {}
