package com.licenta.sport_link.dto;

import com.licenta.sport_link.domain.Sport;
import com.licenta.sport_link.domain.UserAccount;
import java.util.List;

public record UserProfileResponse(
        Long userId,
        String username,
        String name,
        String email,
        List<String> preferredSports,
        String bio,
        String profilePictureUrl
) {
    public static UserProfileResponse from(UserAccount user) {
        List<String> sports = user.getPreferredSports().stream()
                .map(Sport::getDisplayName)
                .sorted()
                .toList();

        String bio = sports.isEmpty()
                ? "No sport preferences set yet."
                : "Preferred sports: " + String.join(", ", sports);

        String email = user.getEmail();
        if (email != null && email.endsWith("@legacy.sportlink.local")) {
            email = null;
        }

        return new UserProfileResponse(
                user.getId(),
                user.getUsername(),
                user.getName(),
                email,
                sports,
                bio,
                user.getProfilePictureUrl()
        );
    }
}
