package com.licenta.sport_link.controller;

import com.licenta.sport_link.dto.SportOptionResponse;
import com.licenta.sport_link.service.SportCatalogService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/sports")
public class SportController {

    private final SportCatalogService sportCatalogService;

    public SportController(SportCatalogService sportCatalogService) {
        this.sportCatalogService = sportCatalogService;
    }

    @GetMapping
    public List<SportOptionResponse> getSports() {
        return sportCatalogService.getAllSports();
    }
}
