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

    // ---------- ACC-01 / ACC-02 / ACC-03 ----------
    private Map<String, Object> addMember(long hid, Map<String, Object> b, String role) {
        String pw = str(b.get("password"));
        if (pw.length() < 6) throw bad("Password must be at least 6 characters");
        try {
            return db.queryForMap("insert into member(household_id,full_name,email,role,password_hash) values(?,?,?,?,?) "
                + "returning member_id,household_id,full_name,email,role",
                hid, str(b.get("fullName")), str(b.get("email")).toLowerCase(), role, enc.encode(pw));
        } catch (DuplicateKeyException e) { throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered"); }
    }

    @PostMapping("/auth/register") @Transactional
    public Map<String, Object> register(@RequestBody Map<String, Object> b) {
        Long hid = db.queryForObject("insert into household(name,address) values(?,?) returning household_id",
            Long.class, str(b.get("householdName")), String.valueOf(b.getOrDefault("address", "")));
        return addMember(hid, b, "owner");
    }

    @PostMapping("/auth/login")
    public Map<String, Object> login(@RequestBody Map<String, Object> b) {
        List<Map<String, Object>> r = db.queryForList("select * from member where email=?", str(b.get("email")).toLowerCase());
        if (r.isEmpty() || r.get(0).get("password_hash") == null
            || !enc.matches(str(b.get("password")), (String) r.get(0).get("password_hash")))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Wrong email or password");
        Map<String, Object> m = new HashMap<>(r.get(0)); m.remove("password_hash"); return m;
    }

    @GetMapping("/households/{hid}/members")
    public List<Map<String, Object>> members(@PathVariable long hid) {
        return db.queryForList("select member_id,household_id,full_name,email,role from member where household_id=? order by member_id", hid);
    }

    private void requireOwner(long hid, Object requester) {
        Integer n = db.queryForObject("select count(*) from member where member_id=? and household_id=? and role='owner'", Integer.class, lng(requester), hid);
        if (n == 0) throw forbidden("Only owners can manage members");
    }

    @PostMapping("/households/{hid}/members")
    public Map<String, Object> addMember(@PathVariable long hid, @RequestBody Map<String, Object> b) {
        requireOwner(hid, b.get("requesterId")); return addMember(hid, b, "member");
    }

    @DeleteMapping("/households/{hid}/members/{id}")
    public Map<String, Object> removeMember(@PathVariable long hid, @PathVariable long id, @RequestParam long requesterId) {
        requireOwner(hid, requesterId);
        if (id == requesterId) throw bad("Owner cannot remove themselves");
        try { db.update("delete from member where member_id=? and household_id=?", id, hid); }
        catch (DataIntegrityViolationException e) { throw new ResponseStatusException(HttpStatus.CONFLICT, "Member still has expenses or chores"); }
        return Map.of("ok", true);
    }

}
