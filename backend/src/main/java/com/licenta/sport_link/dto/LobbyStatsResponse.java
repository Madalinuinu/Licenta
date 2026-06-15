package com.licenta.sport_link.dto;

import java.time.LocalDateTime;
import java.util.List;

public record LobbyStatsResponse(
        List<SportPopularityStat> popularSports,
        List<AreaPopularityStat> populatedAreas,
        LocalDateTime generatedAt
) {
}
