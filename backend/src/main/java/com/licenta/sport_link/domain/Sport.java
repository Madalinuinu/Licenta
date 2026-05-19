package com.licenta.sport_link.domain;

public enum Sport {
    FOOTBALL("Fotbal"),
    BASKETBALL("Baschet"),
    TENNIS("Tenis"),
    VOLLEYBALL("Volei"),
    PADEL("Padel"),
    RUNNING("Alergare"),
    SWIMMING("Inot"),
    CYCLING("Ciclism");

    private final String displayName;

    Sport(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }
}
