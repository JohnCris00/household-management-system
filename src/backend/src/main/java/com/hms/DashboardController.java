package com.hms;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = {"${cors.origin}", "http://127.0.0.1:5173"})
public class DashboardController {
    private final JdbcTemplate db;

    public DashboardController(JdbcTemplate db) {
        this.db = db;
    }

    @GetMapping("/households/{hid}/dashboard")
    public Map<String, Object> dashboard(@PathVariable long hid, @RequestParam long memberId) {
        Map<String, Object> dashboard = new HashMap<>();
        dashboard.put("i_owe", db.queryForObject("select coalesce(sum(s.amount_owed),0) from expense_split s join expense e on e.expense_id=s.expense_id "
                + "where s.member_id=? and e.paid_by<>? and not s.is_settled", BigDecimal.class, memberId, memberId));
        dashboard.put("owed_to_me", db.queryForObject("select coalesce(sum(s.amount_owed),0) from expense_split s join expense e on e.expense_id=s.expense_id "
                + "where e.paid_by=? and s.member_id<>? and not s.is_settled", BigDecimal.class, memberId, memberId));
        dashboard.put("chores", db.queryForList("select * from chore where assigned_to=? and status<>'Verified' and due_date<=current_date+7 order by due_date", memberId));
        dashboard.put("to_verify", db.queryForObject("select count(*) from chore c join member a on a.member_id=c.assigned_to "
                + "where a.household_id=? and c.status='Done' and c.assigned_to<>?", Integer.class, hid, memberId));
        dashboard.put("low_stock", db.queryForObject("select count(*) from inventory_item where household_id=? and quantity<=reorder_level",
                Integer.class, hid));
        return dashboard;
    }
}
