package com.licenta.sport_link.service;

import com.licenta.sport_link.domain.Sport;
import com.licenta.sport_link.dto.SportOptionResponse;
import java.util.Arrays;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class SportCatalogService {

    public List<SportOptionResponse> getAllSports() {
        return Arrays.stream(Sport.values())
                .map(SportOptionResponse::from)
                .toList();
    }
}
