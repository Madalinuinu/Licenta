package com.licenta.sport_link.util;

import com.licenta.sport_link.domain.Sport;
import java.util.Locale;
import java.util.Set;

public final class SportMatcher {

    private SportMatcher() {
    }

    public static boolean matchesPreferred(String lobbySport, Set<Sport> preferredSports) {
        if (lobbySport == null || lobbySport.isBlank() || preferredSports == null || preferredSports.isEmpty()) {
            return false;
        }

        String normalizedLobbySport = normalize(lobbySport);
        for (Sport sport : preferredSports) {
            if (normalize(sport.name()).equals(normalizedLobbySport)
                    || normalize(sport.getDisplayName()).equals(normalizedLobbySport)) {
                return true;
            }
        }
        return false;
    }

    private static String normalize(String value) {
        return value.trim().toLowerCase(Locale.ROOT).replace(' ', '_');
    }
}
