package com.licenta.sport_link.dto;

public record SportPopularityStat(
        int rank,
        String sport,
        int totalPeople,
        int lobbyCount
) {
}
