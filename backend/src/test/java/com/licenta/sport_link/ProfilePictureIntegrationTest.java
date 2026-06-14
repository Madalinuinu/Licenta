package com.licenta.sport_link;

import com.licenta.sport_link.domain.UserAccount;
import com.licenta.sport_link.dto.UpdateProfilePictureResponse;
import com.licenta.sport_link.dto.UpdateProfilePictureRequest;
import com.licenta.sport_link.repository.UserAccountRepository;
import com.licenta.sport_link.service.UserProfileService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

@SpringBootTest(classes = {SportLinkApplication.class, TestMailConfig.class})
class ProfilePictureIntegrationTest {

    private static final String SMALL_JPEG =
            "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hcy5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA8A/9k=";

    @Autowired
    private UserProfileService userProfileService;

    @Autowired
    private UserAccountRepository userAccountRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void updateProfilePictureStoresImage() {
        UserAccount user = new UserAccount();
        user.setUsername("picuser");
        user.setName("Picuser");
        user.setEmail("picuser@example.com");
        user.setPassword(passwordEncoder.encode("secret123"));
        user.setEmailVerified(true);
        user.setOnboardingComplete(true);
        Long userId = userAccountRepository.save(user).getId();

        UpdateProfilePictureResponse response = userProfileService.updateProfilePicture(
                new UpdateProfilePictureRequest(userId, SMALL_JPEG)
        );

        assertNotNull(response);
        assertEquals(SMALL_JPEG, response.profilePictureUrl());

        UserAccount reloaded = userAccountRepository.findById(userId).orElseThrow();
        assertEquals(SMALL_JPEG, reloaded.getProfilePictureUrl());
    }
}
