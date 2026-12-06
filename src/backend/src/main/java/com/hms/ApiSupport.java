package com.hms;

import java.math.BigDecimal;
import java.sql.Date;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

final class ApiSupport {
    private ApiSupport() {}

    static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    static ResponseStatusException forbidden(String message) {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, message);
    }

    static BigDecimal decimal(Object value) {
        try {
            return new BigDecimal(value.toString());
        } catch (Exception e) {
            throw bad("Invalid number");
        }
    }

    static long longId(Object value) {
        try {
            return Long.parseLong(value.toString());
        } catch (Exception e) {
            throw bad("Invalid id");
        }
    }

    static String text(Object value) {
        if (value == null || value.toString().isBlank()) {
            throw bad("Missing required field");
        }
        return value.toString().trim();
    }

    static boolean has(String value) {
        return value != null && !value.isBlank();
    }

    static Date date(Object value) {
        try {
            return Date.valueOf(text(value));
        } catch (IllegalArgumentException e) {
            throw bad("Invalid date");
        }
    }
}
