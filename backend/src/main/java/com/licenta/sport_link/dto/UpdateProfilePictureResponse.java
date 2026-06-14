package com.licenta.sport_link.dto;

public record UpdateProfilePictureResponse(
        Long userId,
        String profilePictureUrl
) {
}
