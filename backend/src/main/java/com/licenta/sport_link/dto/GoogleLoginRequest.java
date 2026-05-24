package com.licenta.sport_link.dto;

import jakarta.validation.constraints.NotBlank;

public record GoogleLoginRequest(
        @NotBlank String idToken,
        Boolean rememberMe
) {
}
