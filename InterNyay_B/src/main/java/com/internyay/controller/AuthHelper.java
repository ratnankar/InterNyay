package com.internyay.controller;

import com.internyay.entity.User;
import com.internyay.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class AuthHelper {

    private final UserRepository userRepo;

    public Long currentAccountId() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        try {
            return Long.valueOf(a.getName());
        } catch (NumberFormatException | NullPointerException e) {
            throw new AccessDeniedException("Invalid session — please sign in again");
        }
    }

    public User currentAccount() {
        return userRepo.findById(currentAccountId())
                .orElseThrow(() -> new RuntimeException("User not found"));
    }

    public Long currentUserId() {
        User me = currentAccount();
        if (me.isAssociate()) {
            if (me.getAdvocate() == null) {
                throw new AccessDeniedException("This associate account is not linked to an advocate");
            }
            return me.getAdvocate().getId();
        }
        return me.getId();
    }

    public boolean isAssociate() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        return a != null && a.getAuthorities().stream()
                .anyMatch(g -> "ROLE_ASSOCIATE".equals(g.getAuthority()));
    }

    public void requireNotAssociate() {
        if (isAssociate()) {
            throw new AccessDeniedException("Associates cannot view or change fee and transaction details");
        }
    }
}
