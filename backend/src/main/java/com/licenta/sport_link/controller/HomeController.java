package com.licenta.sport_link.controller;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HomeController {

    @GetMapping("/")
    public Map<String, String> home() {
        Map<String, String> routes = new LinkedHashMap<>();
        routes.put("message", "SportLink backend is running");
        routes.put("health", "/health");
        routes.put("registerInit", "POST /api/auth/register/init");
        routes.put("verifyEmail", "POST /api/auth/verify-email");
        routes.put("resendCode", "POST /api/auth/resend-code");
        routes.put("onboardingSports", "POST /api/auth/onboarding/sports");
        routes.put("login", "POST /api/auth/login");
        routes.put("sports", "GET /api/sports");
        routes.put("userProfile", "GET /api/users/{userId}/profile");
        routes.put("createLobby", "POST /api/lobbies");
        routes.put("activeLobbies", "GET /api/lobbies/active?userId={userId}");
        return routes;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "UP");
    }
}
