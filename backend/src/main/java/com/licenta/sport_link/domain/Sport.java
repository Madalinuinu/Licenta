package com.licenta.sport_link.domain;

public enum Sport {
    FOOTBALL("Football", true),
    BASKETBALL("Basketball", true),
    TENNIS("Tennis", true),
    VOLLEYBALL("Volleyball", true),
    RUNNING("Running", true),
    SWIMMING("Swimming", true),
    WORKOUT("Workout", true),
    GYM("Gym", true),
    CLIMBING("Climbing", true),
    PADEL("Padel", false),
    CYCLING("Cycling", false);

    private final String displayName;
    private final boolean selectable;

    Sport(String displayName, boolean selectable) {
        this.displayName = displayName;
        this.selectable = selectable;
    }

    public String getDisplayName() {
        return displayName;
    }

    public boolean isSelectable() {
        return selectable;
    }
}
