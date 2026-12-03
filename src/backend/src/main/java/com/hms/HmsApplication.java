package com.hms;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

@SpringBootApplication
public class HmsApplication {
    public static void main(String[] args) { SpringApplication.run(HmsApplication.class, args); }

    // Gives the seeded members a hashed demo password (password123).
    @Bean CommandLineRunner seedPasswords(JdbcTemplate db) {
        return a -> db.update("update member set password_hash=? where password_hash is null",
                new BCryptPasswordEncoder().encode("password123"));
    }
}
