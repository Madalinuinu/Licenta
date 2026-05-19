package com.licenta.sport_link.dto;

import com.licenta.sport_link.domain.Sport;

public record SportOptionResponse(
        String code,
        String displayName
) {
    public static SportOptionResponse from(Sport sport) {
        return new SportOptionResponse(sport.name(), sport.getDisplayName());
    }
}
