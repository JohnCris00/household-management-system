package com.hms;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountService {
    private final JdbcTemplate db;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public AccountService(JdbcTemplate db) {
        this.db = db;
    }

    @Transactional
    public Map<String, Object> register(Map<String, Object> body) {
        Long householdId = db.queryForObject(
            "insert into household(name,address) values(?,?) returning household_id",
            Long.class, ApiSupport.text(body.get("householdName")),
            String.valueOf(body.getOrDefault("address", "")));
        return addMember(householdId, body, "owner");
    }

    public Map<String, Object> login(Map<String, Object> body) {
        List<Map<String, Object>> rows = db.queryForList(
            "select * from member where email=?",
            ApiSupport.text(body.get("email")).toLowerCase());
        if (rows.isEmpty() || rows.get(0).get("password_hash") == null
            || !encoder.matches(ApiSupport.text(body.get("password")),
                (String) rows.get(0).get("password_hash"))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Wrong email or password");
        }
        Map<String, Object> member = new HashMap<>(rows.get(0));
        member.remove("password_hash");
        return member;
    }

    public List<Map<String, Object>> members(long householdId) {
        return db.queryForList(
            "select member_id,household_id,full_name,email,role from member where household_id=? order by member_id",
            householdId);
    }

    public Map<String, Object> household(long householdId) {
        return db.queryForMap(
            "select household_id,name,address from household where household_id=?",
            householdId);
    }

    public Map<String, Object> addMember(long householdId, Map<String, Object> body) {
        requireOwner(householdId, body.get("requesterId"));
        return addMember(householdId, body, "member");
    }

    public Map<String, Object> removeMember(long householdId, long memberId, long requesterId) {
        requireOwner(householdId, requesterId);
        if (memberId == requesterId) {
            throw ApiSupport.bad("Owner cannot remove themselves");
        }
        try {
            db.update("delete from member where member_id=? and household_id=?", memberId, householdId);
        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Member still has expenses or chores");
        }
        return Map.of("ok", true);
    }

    private void requireOwner(long householdId, Object requesterId) {
        Integer count = db.queryForObject(
            "select count(*) from member where member_id=? and household_id=? and role='owner'",
            Integer.class, ApiSupport.longId(requesterId), householdId);
        if (count == 0) {
            throw ApiSupport.forbidden("Only owners can manage members");
        }
    }

    private Map<String, Object> addMember(long householdId, Map<String, Object> body, String role) {
        String password = ApiSupport.text(body.get("password"));
        if (password.length() < 6) {
            throw ApiSupport.bad("Password must be at least 6 characters");
        }
        try {
            return db.queryForMap(
                "insert into member(household_id,full_name,email,role,password_hash) values(?,?,?,?,?) "
                    + "returning member_id,household_id,full_name,email,role",
                householdId, ApiSupport.text(body.get("fullName")),
                ApiSupport.text(body.get("email")).toLowerCase(), role,
                encoder.encode(password));
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
        }
    }
}
