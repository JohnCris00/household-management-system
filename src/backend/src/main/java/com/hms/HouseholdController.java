package com.hms;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = {"${cors.origin}", "http://127.0.0.1:5173"})
public class HouseholdController {
    private final JdbcTemplate db;
    private final BCryptPasswordEncoder enc = new BCryptPasswordEncoder();

    public HouseholdController(JdbcTemplate db) {
        this.db = db;
    }

    private Map<String, Object> addMember(long householdId, Map<String, Object> body, String role) {
        String password = Api.str(body.get("password"));
        if (password.length() < 6) {
            throw Api.bad("Password must be at least 6 characters");
        }
        try {
            return db.queryForMap("insert into member(household_id,full_name,email,role,password_hash) values(?,?,?,?,?) "
                    + "returning member_id,household_id,full_name,email,role",
                    householdId, Api.str(body.get("fullName")), Api.str(body.get("email")).toLowerCase(), role,
                    enc.encode(password));
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
        }
    }

    @PostMapping("/auth/register")
    @Transactional
    public Map<String, Object> register(@RequestBody Map<String, Object> body) {
        Long householdId = db.queryForObject("insert into household(name,address) values(?,?) returning household_id",
                Long.class, Api.str(body.get("householdName")), String.valueOf(body.getOrDefault("address", "")));
        return addMember(householdId, body, "owner");
    }

    @PostMapping("/auth/login")
    public Map<String, Object> login(@RequestBody Map<String, Object> body) {
        List<Map<String, Object>> rows = db.queryForList("select * from member where email=?",
                Api.str(body.get("email")).toLowerCase());
        if (rows.isEmpty() || rows.get(0).get("password_hash") == null
                || !enc.matches(Api.str(body.get("password")), (String) rows.get(0).get("password_hash"))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Wrong email or password");
        }
        Map<String, Object> member = new HashMap<>(rows.get(0));
        member.remove("password_hash");
        return member;
    }

    @GetMapping("/households/{hid}/members")
    public List<Map<String, Object>> members(@PathVariable long hid) {
        return db.queryForList("select member_id,household_id,full_name,email,role from member where household_id=? order by member_id", hid);
    }

    private void requireOwner(long householdId, Object requester) {
        Integer count = db.queryForObject("select count(*) from member where member_id=? and household_id=? and role='owner'",
                Integer.class, Api.lng(requester), householdId);
        if (count == 0) {
            throw Api.forbidden("Only owners can manage members");
        }
    }

    @PostMapping("/households/{hid}/members")
    public Map<String, Object> addMember(@PathVariable long hid, @RequestBody Map<String, Object> body) {
        requireOwner(hid, body.get("requesterId"));
        return addMember(hid, body, "member");
    }

    @DeleteMapping("/households/{hid}/members/{id}")
    public Map<String, Object> removeMember(@PathVariable long hid, @PathVariable long id,
            @RequestParam long requesterId) {
        requireOwner(hid, requesterId);
        if (id == requesterId) {
            throw Api.bad("Owner cannot remove themselves");
        }
        try {
            db.update("delete from member where member_id=? and household_id=?", id, hid);
        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Member still has expenses or chores");
        }
        return Map.of("ok", true);
    }

    @GetMapping("/households/{hid}")
    public Map<String, Object> household(@PathVariable long hid) {
        return db.queryForMap("select household_id, name, address from household where household_id=?", hid);
    }
}
