package com.licenta.sport_link;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.mail.javamail.JavaMailSender;
import org.mockito.Mockito;

@TestConfiguration
public class TestMailConfig {

    @Bean
    @Primary
    JavaMailSender javaMailSender() {
        return Mockito.mock(JavaMailSender.class);
    }
}
