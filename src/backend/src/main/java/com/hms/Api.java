package com.hms;

import java.math.BigDecimal;
import java.sql.Date;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class Api {
    private Api() {}

    public static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    public static ResponseStatusException forbidden(String message) {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, message);
    }

    public static BigDecimal dec(Object value) {
        try {
            return new BigDecimal(value.toString());
        } catch (Exception e) {
            throw bad("Invalid number");
        }
    }

    public static long lng(Object value) {
        try {
            return Long.parseLong(value.toString());
        } catch (Exception e) {
            throw bad("Invalid id");
        }
    }

    public static String str(Object value) {
        if (value == null || value.toString().isBlank()) {
            throw bad("Missing required field");
        }
        return value.toString().trim();
    }

    public static boolean has(String value) {
        return value != null && !value.isBlank();
    }

    public static Date date(Object value) {
        try {
            return Date.valueOf(str(value));
        } catch (IllegalArgumentException e) {
            throw bad("Invalid date");
        }
    }
}
