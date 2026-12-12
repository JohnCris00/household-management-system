package com.hms;

import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class ChoreService {
    private final JdbcTemplate db;

    public ChoreService(JdbcTemplate db) {
        this.db = db;
    }

    public List<Map<String, Object>> list(long householdId, String status) {
        String query = "select c.*, a.full_name assignee_name, v.full_name verifier_name "
            + "from chore c join member a on a.member_id=c.assigned_to "
            + "left join member v on v.member_id=c.verified_by "
            + "where a.household_id=?"
            + (ApiSupport.has(status) ? " and c.status=?" : "") + " order by c.due_date";
        return ApiSupport.has(status)
            ? db.queryForList(query, householdId, status)
            : db.queryForList(query, householdId);
    }

        public Map<String, Object> create(Map<String, Object> body) {
            long householdId = ApiSupport.longId(body.get("householdId"));
            long assignee = ApiSupport.longId(body.get("assignedTo"));
            Integer inHousehold = db.queryForObject(
                "select count(*) from member where member_id=? and household_id=?",
                Integer.class, assignee, householdId);
            if (inHousehold == null || inHousehold == 0) {
                throw ApiSupport.bad("Assignee is not a member of this household");
        }
        Long id = db.queryForObject(
            "insert into chore(title,assigned_to,due_date) values(?,?,?) returning chore_id",
            Long.class, ApiSupport.text(body.get("title")), assignee,
            ApiSupport.date(body.get("dueDate")));
        return Map.of("chore_id", id);
    }

    public Map<String, Object> markDone(long choreId, Map<String, Object> body) {
        int updated = db.update(
            "update chore set status='Done' where chore_id=? and assigned_to=? and status='Pending'",
            choreId, ApiSupport.longId(body.get("memberId")));
        if (updated == 0) {
            throw ApiSupport.forbidden("Only the assignee can mark a pending chore as done");
        }
        return Map.of("ok", true);
    }

    public Map<String, Object> verify(long choreId, Map<String, Object> body) {
        long memberId = ApiSupport.longId(body.get("memberId"));
        boolean approve = Boolean.parseBoolean(String.valueOf(body.get("approve")));
        int updated = approve
            ? db.update(
                "update chore set status='Verified',verified_by=? "
                    + "where chore_id=? and status='Done' and assigned_to<>?",
                memberId, choreId, memberId)
            : db.update(
                "update chore set status='Pending',verified_by=null "
                    + "where chore_id=? and status='Done' and assigned_to<>?",
                choreId, memberId);
        if (updated == 0) {
            throw ApiSupport.forbidden("A different member must verify a chore that is marked done");
        }
        return Map.of("ok", true);
    }
}
