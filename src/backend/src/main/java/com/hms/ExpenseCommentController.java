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
public class ExpenseCommentController {
    private final ExpenseService expenses;

    public ExpenseCommentController(ExpenseService expenses) {
        this.expenses = expenses;
    }

    @GetMapping("/expenses/{id}/comments")
    public List<Map<String, Object>> comments(@PathVariable long id) {
        return expenses.comments(id);
    }

    @PostMapping("/expenses/{id}/comments")
    public Map<String, Object> addComment(@PathVariable long id, @RequestBody Map<String, Object> body) {
        return expenses.addComment(id, body);
    }

    @DeleteMapping("/comments/{cid}")
    public Map<String, Object> deleteComment(@PathVariable long cid, @RequestParam long memberId) {
        return expenses.deleteComment(cid, memberId);
    }
}
