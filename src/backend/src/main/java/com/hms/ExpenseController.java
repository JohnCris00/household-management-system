package com.hms;

import java.util.List;
import java.util.Map;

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
public class ExpenseController {
    private final ExpenseService expenses;

    public ExpenseController(ExpenseService expenses) {
        this.expenses = expenses;
    }

    @GetMapping("/households/{hid}/expenses")
    public List<Map<String, Object>> expenses(@PathVariable long hid,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to) {
        return expenses.list(hid, category, from, to);
    }

    @PostMapping("/expenses")
    public Map<String, Object> createExpense(@RequestBody Map<String, Object> body) {
        return expenses.create(body);
    }

    @GetMapping("/households/{hid}/splits")
    public List<Map<String, Object>> splits(@PathVariable long hid) {
        return expenses.splits(hid);
    }

    @PutMapping("/splits/{id}/settle")
    public Map<String, Object> settle(@PathVariable long id) {
        return expenses.settle(id);
    }

    @GetMapping("/households/{hid}/balances")
    public List<Map<String, Object>> balances(@PathVariable long hid) {
        return expenses.balances(hid);
    }
}
