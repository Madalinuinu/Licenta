package com.licenta.sport_link.dto;

import java.util.List;

public record AreaPopularityStat(
        int rank,
        String location,
        Double locationLat,
        Double locationLon,
        int totalPeople,
        int lobbyCount,
        List<AreaSportStat> sports
) {
}
