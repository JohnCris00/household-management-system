package com.hms;

import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = {"${cors.origin}", "http://127.0.0.1:5173"})
public class HouseholdController {
    private final AccountService accounts;

    public HouseholdController(AccountService accounts) {
        this.accounts = accounts;
    }

    @PostMapping("/auth/register")
    public Map<String, Object> register(@RequestBody Map<String, Object> body) {
        return accounts.register(body);
    }

    @PostMapping("/auth/login")
    public Map<String, Object> login(@RequestBody Map<String, Object> body) {
        return accounts.login(body);
    }

    @GetMapping("/households/{hid}/members")
    public List<Map<String, Object>> members(@PathVariable long hid) {
        return accounts.members(hid);
    }

    @PostMapping("/households/{hid}/members")
    public Map<String, Object> addMember(@PathVariable long hid, @RequestBody Map<String, Object> body) {
        return accounts.addMember(hid, body);
    }

    @DeleteMapping("/households/{hid}/members/{id}")
    public Map<String, Object> removeMember(@PathVariable long hid, @PathVariable long id,
            @RequestParam long requesterId) {
        return accounts.removeMember(hid, id, requesterId);
    }

    @GetMapping("/households/{hid}")
    public Map<String, Object> household(@PathVariable long hid) {
        return accounts.household(hid);
    }
}
