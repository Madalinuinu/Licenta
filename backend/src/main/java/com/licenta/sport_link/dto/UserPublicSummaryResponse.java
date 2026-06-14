package com.licenta.sport_link.dto;

import com.licenta.sport_link.domain.UserAccount;

public record UserPublicSummaryResponse(
        Long userId,
        String username,
        String name,
        String profilePictureUrl
) {
    public static UserPublicSummaryResponse from(UserAccount user) {
        return new UserPublicSummaryResponse(
                user.getId(),
                user.getUsername(),
                user.getName(),
                user.getProfilePictureUrl()
        );
    }
}
