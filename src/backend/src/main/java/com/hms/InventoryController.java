package com.hms;

import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = {"${cors.origin}", "http://127.0.0.1:5173"})
public class InventoryController {
    private final JdbcTemplate db;

    public InventoryController(JdbcTemplate db) {
        this.db = db;
    }

    @GetMapping("/households/{hid}/items")
    public List<Map<String, Object>> items(@PathVariable long hid) {
        return db.queryForList("select *, (quantity <= reorder_level) as low_stock from inventory_item where household_id=? order by name", hid);
    }

    @PostMapping("/households/{hid}/items")
    public Map<String, Object> addItem(@PathVariable long hid, @RequestBody Map<String, Object> body) {
        Long id = db.queryForObject("insert into inventory_item(household_id,name,quantity,unit,location,reorder_level) values(?,?,?,?,?,?) returning item_id",
                Long.class, hid, Api.str(body.get("name")), (int) Api.lng(body.get("quantity")),
                String.valueOf(body.getOrDefault("unit", "pcs")), String.valueOf(body.getOrDefault("location", "")),
                (int) Api.lng(body.get("reorderLevel")));
        return Map.of("item_id", id);
    }

    @PutMapping("/items/{id}")
    public Map<String, Object> editItem(@PathVariable long id, @RequestBody Map<String, Object> body) {
        db.update("update inventory_item set name=?, quantity=?, unit=?, location=?, reorder_level=? where item_id=?",
                Api.str(body.get("name")), (int) Api.lng(body.get("quantity")),
                String.valueOf(body.get("unit")), String.valueOf(body.get("location")),
                (int) Api.lng(body.get("reorderLevel")), id);
        return Map.of("ok", true);
    }

    @PostMapping("/items/{id}/restock")
    @Transactional
    public Map<String, Object> restock(@PathVariable long id, @RequestBody Map<String, Object> body) {
        int quantity = (int) Api.lng(body.get("qtyAdded"));
        if (quantity <= 0) {
            throw Api.bad("Quantity added must be greater than 0");
        }
        Object expenseValue = body.get("expenseId");
        Long expenseId = (expenseValue == null || expenseValue.toString().isBlank()) ? null : Api.lng(expenseValue);
        if (expenseId != null && db.queryForObject("select count(*) from expense e join member m on m.member_id=e.paid_by "
                + "join inventory_item i on i.household_id=m.household_id where e.expense_id=? and i.item_id=?",
                Integer.class, expenseId, id) == 0) {
            throw Api.bad("Linked expense not found in this household");
        }
        db.update("insert into restock(item_id,expense_id,qty_added) values(?,?,?)", id, expenseId, quantity);
        db.update("update inventory_item set quantity=quantity+? where item_id=?", quantity, id);
        return Map.of("ok", true);
    }

    @GetMapping("/households/{hid}/restocks")
    public List<Map<String, Object>> restocks(@PathVariable long hid) {
        return db.queryForList("select r.*, i.name item_name from restock r join inventory_item i on i.item_id=r.item_id "
                + "where i.household_id=? order by r.restock_id desc limit 20", hid);
    }
}
