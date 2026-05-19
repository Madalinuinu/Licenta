package com.licenta.sport_link.dto;

import com.licenta.sport_link.domain.Sport;
import com.licenta.sport_link.domain.UserAccount;
import java.util.List;

public record AuthResponse(
        Long userId,
        String name,
        String username,
        String email,
        boolean emailVerified,
        boolean onboardingComplete,
        List<String> preferredSports
) {
    public static AuthResponse from(UserAccount user) {
        List<String> sports = user.getPreferredSports().stream()
                .map(Sport::name)
                .sorted()
                .toList();

        return new AuthResponse(
                user.getId(),
                user.getName(),
                user.getUsername(),
                user.getEmail(),
                user.isEmailVerified(),
                user.isOnboardingComplete(),
                sports
        );
    }
}
