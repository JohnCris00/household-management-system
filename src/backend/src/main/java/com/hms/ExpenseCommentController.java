package com.hms;

import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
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
public class ExpenseCommentController {
    private final JdbcTemplate db;

    public ExpenseCommentController(JdbcTemplate db) {
        this.db = db;
    }

    @GetMapping("/expenses/{id}/comments")
    public List<Map<String, Object>> comments(@PathVariable long id) {
        return db.queryForList("select c.comment_id, c.member_id, c.body, c.is_concern, c.created_at, m.full_name, m.role "
                + "from expense_comment c join member m on m.member_id=c.member_id where c.expense_id=? "
                + "order by c.created_at, c.comment_id", id);
    }

    @PostMapping("/expenses/{id}/comments")
    public Map<String, Object> addComment(@PathVariable long id, @RequestBody Map<String, Object> body) {
        long memberId = Api.lng(body.get("memberId"));
        String commentBody = Api.str(body.get("body"));
        if (commentBody.length() > 500) {
            throw Api.bad("Comment is too long (max 500 characters)");
        }
        Integer allowed = db.queryForObject("select count(*) from expense e join member p on p.member_id=e.paid_by "
                + "join member m on m.household_id=p.household_id where e.expense_id=? and m.member_id=?",
                Integer.class, id, memberId);
        if (allowed == 0) {
            throw Api.forbidden("Only members of this household can comment on this expense");
        }
        Long commentId = db.queryForObject("insert into expense_comment(expense_id,member_id,body,is_concern) values(?,?,?,?) returning comment_id",
                Long.class, id, memberId, commentBody,
                Boolean.parseBoolean(String.valueOf(body.getOrDefault("isConcern", "false"))));
        return Map.of("comment_id", commentId);
    }

    @DeleteMapping("/comments/{cid}")
    public Map<String, Object> deleteComment(@PathVariable long cid, @RequestParam long memberId) {
        if (db.update("delete from expense_comment where comment_id=? and member_id=?", cid, memberId) == 0) {
            throw Api.forbidden("You can only delete your own comments");
        }
        return Map.of("ok", true);
    }
}
