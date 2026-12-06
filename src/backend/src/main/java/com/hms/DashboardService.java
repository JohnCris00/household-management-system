package com.hms;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class DashboardService {
    private final JdbcTemplate db;

    public DashboardService(JdbcTemplate db) {
        this.db = db;
    }

    public Map<String, Object> summary(long householdId, long memberId) {
        Map<String, Object> summary = new HashMap<>();
        summary.put("i_owe", db.queryForObject(
            "select coalesce(sum(s.amount_owed),0) from expense_split s "
                + "join expense e on e.expense_id=s.expense_id "
                + "where s.member_id=? and e.paid_by<>? and not s.is_settled",
            BigDecimal.class, memberId, memberId));
        summary.put("owed_to_me", db.queryForObject(
            "select coalesce(sum(s.amount_owed),0) from expense_split s "
                + "join expense e on e.expense_id=s.expense_id "
                + "where e.paid_by=? and s.member_id<>? and not s.is_settled",
            BigDecimal.class, memberId, memberId));
        summary.put("chores", db.queryForList(
            "select * from chore where assigned_to=? and status<>'Verified' "
                + "and due_date<=current_date+7 order by due_date",
            memberId));
        summary.put("to_verify", db.queryForObject(
            "select count(*) from chore c join member a on a.member_id=c.assigned_to "
                + "where a.household_id=? and c.status='Done' and c.assigned_to<>?",
            Integer.class, householdId, memberId));
        summary.put("low_stock", db.queryForObject(
            "select count(*) from inventory_item "
                + "where household_id=? and quantity<=reorder_level",
            Integer.class, householdId));
        return summary;
    }
}
