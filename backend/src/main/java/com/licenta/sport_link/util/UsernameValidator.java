package com.licenta.sport_link.util;

import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class UsernameValidator {

    private static final Pattern USERNAME_PATTERN = Pattern.compile("^[a-z][a-z0-9_.-]{2,29}$");
    private static final Set<String> RESERVED = Set.of(
            "admin", "administrator", "root", "sportlink", "support", "help", "system", "null", "undefined"
    );

    private UsernameValidator() {
    }

    public static String normalize(String username) {
        if (username == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "username is required");
        }
        return username.trim().toLowerCase();
    }

    public static void validate(String username) {
        String normalized = normalize(username);

        if (!USERNAME_PATTERN.matcher(normalized).matches()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Username must be 3-30 characters, start with a letter, and use only lowercase letters, numbers, dot, underscore or dash"
            );
        }

        if (RESERVED.contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This username is reserved");
        }
    }
}
