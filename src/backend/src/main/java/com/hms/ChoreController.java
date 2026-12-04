package com.hms;

import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = {"${cors.origin}", "http://127.0.0.1:5173"})
public class ChoreController {
    private final JdbcTemplate db;

    public ChoreController(JdbcTemplate db) {
        this.db = db;
    }

    @GetMapping("/households/{hid}/chores")
    public List<Map<String, Object>> chores(@PathVariable long hid,
            @RequestParam(required = false) String status) {
        String query = "select c.*, a.full_name assignee_name, v.full_name verifier_name from chore c "
                + "join member a on a.member_id=c.assigned_to left join member v on v.member_id=c.verified_by "
                + "where a.household_id=?"
                + (Api.has(status) ? " and c.status=?" : "") + " order by c.due_date";
        return Api.has(status) ? db.queryForList(query, hid, status) : db.queryForList(query, hid);
    }

    @PostMapping("/chores")
    public Map<String, Object> createChore(@RequestBody Map<String, Object> body) {
        Long id = db.queryForObject("insert into chore(title,assigned_to,due_date) values(?,?,?) returning chore_id",
                Long.class, Api.str(body.get("title")), Api.lng(body.get("assignedTo")), Api.date(body.get("dueDate")));
        return Map.of("chore_id", id);
    }

    @PutMapping("/chores/{id}/done")
    public Map<String, Object> done(@PathVariable long id, @RequestBody Map<String, Object> body) {
        int updated = db.update("update chore set status='Done' where chore_id=? and assigned_to=? and status='Pending'",
                id, Api.lng(body.get("memberId")));
        if (updated == 0) {
            throw Api.forbidden("Only the assignee can mark a pending chore as done");
        }
        return Map.of("ok", true);
    }

    @PutMapping("/chores/{id}/verify")
    public Map<String, Object> verify(@PathVariable long id, @RequestBody Map<String, Object> body) {
        long memberId = Api.lng(body.get("memberId"));
        int updated;
        if (Boolean.parseBoolean(String.valueOf(body.get("approve")))) {
            updated = db.update("update chore set status='Verified', verified_by=? where chore_id=? and status='Done' and assigned_to<>?",
                    memberId, id, memberId);
        } else {
            updated = db.update("update chore set status='Pending', verified_by=null where chore_id=? and status='Done' and assigned_to<>?",
                    id, memberId);
        }
        if (updated == 0) {
            throw Api.forbidden("A different member must verify a chore that is marked done");
        }
        return Map.of("ok", true);
    }
}
