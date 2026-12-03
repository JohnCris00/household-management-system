package com.hms;

import java.math.BigDecimal;
import java.sql.Date;
import java.util.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "${cors.origin}")
public class Api {
    private final JdbcTemplate db;
    private final BCryptPasswordEncoder enc = new BCryptPasswordEncoder();
    public Api(JdbcTemplate db) { this.db = db; }


    static ResponseStatusException bad(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }
    static ResponseStatusException forbidden(String m) { return new ResponseStatusException(HttpStatus.FORBIDDEN, m); }
    static BigDecimal dec(Object o) { try { return new BigDecimal(o.toString()); } catch (Exception e) { throw bad("Invalid number"); } }
    static long lng(Object o) { try { return Long.parseLong(o.toString()); } catch (Exception e) { throw bad("Invalid id"); } }
    static String str(Object o) { if (o == null || o.toString().isBlank()) throw bad("Missing required field"); return o.toString().trim(); }
    static boolean has(String s) { return s != null && !s.isBlank(); }
    static Date date(Object o) { try { return Date.valueOf(str(o)); } catch (IllegalArgumentException e) { throw bad("Invalid date"); } }

}
