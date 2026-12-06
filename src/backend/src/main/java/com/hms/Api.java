package com.hms;

import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "${cors.origin}")
public class Api {
    private final AccountService accounts;
    private final ExpenseService expenses;
    private final ChoreService chores;
    private final InventoryService inventory;
    private final DashboardService dashboard;

    public Api(AccountService accounts, ExpenseService expenses, ChoreService chores,
               InventoryService inventory, DashboardService dashboard) {
        this.accounts = accounts;
        this.expenses = expenses;
        this.chores = chores;
        this.inventory = inventory;
        this.dashboard = dashboard;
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

    @GetMapping("/households/{hid}/chores")
    public List<Map<String, Object>> chores(@PathVariable long hid,
                                            @RequestParam(required = false) String status) {
        return chores.list(hid, status);
    }

    @PostMapping("/chores")
    public Map<String, Object> createChore(@RequestBody Map<String, Object> body) {
        return chores.create(body);
    }

    @PutMapping("/chores/{id}/done")
    public Map<String, Object> done(@PathVariable long id, @RequestBody Map<String, Object> body) {
        return chores.markDone(id, body);
    }

    @PutMapping("/chores/{id}/verify")
    public Map<String, Object> verify(@PathVariable long id, @RequestBody Map<String, Object> body) {
        return chores.verify(id, body);
    }

    @GetMapping("/households/{hid}/items")
    public List<Map<String, Object>> items(@PathVariable long hid) {
        return inventory.items(hid);
    }

    @PostMapping("/households/{hid}/items")
    public Map<String, Object> addItem(@PathVariable long hid, @RequestBody Map<String, Object> body) {
        return inventory.addItem(hid, body);
    }

    @PutMapping("/items/{id}")
    public Map<String, Object> editItem(@PathVariable long id, @RequestBody Map<String, Object> body) {
        return inventory.editItem(id, body);
    }

    @PostMapping("/items/{id}/restock")
    public Map<String, Object> restock(@PathVariable long id, @RequestBody Map<String, Object> body) {
        return inventory.restock(id, body);
    }

    @GetMapping("/households/{hid}/restocks")
    public List<Map<String, Object>> restocks(@PathVariable long hid) {
        return inventory.restocks(hid);
    }

    @GetMapping("/households/{hid}/dashboard")
    public Map<String, Object> dashboard(@PathVariable long hid, @RequestParam long memberId) {
        return dashboard.summary(hid, memberId);
    }
}
