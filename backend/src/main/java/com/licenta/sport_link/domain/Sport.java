package com.licenta.sport_link.domain;

public enum Sport {
    FOOTBALL("Fotbal", true),
    BASKETBALL("Baschet", true),
    TENNIS("Tenis", true),
    VOLLEYBALL("Volei", true),
    RUNNING("Alergare", true),
    SWIMMING("Inot", true),
    WORKOUT("Workout", true),
    GYM("Gym", true),
    CLIMBING("Climbing", true),
    PADEL("Padel", false),
    CYCLING("Ciclism", false);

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
