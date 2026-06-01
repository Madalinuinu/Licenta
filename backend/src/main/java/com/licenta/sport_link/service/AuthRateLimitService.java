package com.licenta.sport_link.service;

import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthRateLimitService {

    private final Map<String, AttemptWindow> windows = new ConcurrentHashMap<>();

    public void checkLogin(HttpServletRequest request) {
        check(request, "login", 12, 300);
    }

    public void checkRegister(HttpServletRequest request) {
        check(request, "register", 10, 3600);
    }

    public void checkEmailCode(HttpServletRequest request) {
        check(request, "email-code", 8, 3600);
    }

    private void check(HttpServletRequest request, String action, int maxAttempts, int windowSeconds) {
        String key = action + ":" + resolveClientKey(request);
        long now = Instant.now().getEpochSecond();
        AttemptWindow window = windows.computeIfAbsent(key, ignored -> new AttemptWindow());

        synchronized (window) {
            if (now - window.windowStart > windowSeconds) {
                window.windowStart = now;
                window.attempts = 0;
            }
            window.attempts++;
            if (window.attempts > maxAttempts) {
                throw new ResponseStatusException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Too many attempts. Please try again later."
                );
            }
        }
    }

    private String resolveClientKey(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    private static class AttemptWindow {
        private long windowStart = Instant.now().getEpochSecond();
        private int attempts;
    }
}
