package com.hms;

import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InventoryService {
    private final JdbcTemplate db;

    public InventoryService(JdbcTemplate db) {
        this.db = db;
    }

    public List<Map<String, Object>> items(long householdId) {
        return db.queryForList(
            "select *, (quantity <= reorder_level) as low_stock "
                + "from inventory_item where household_id=? order by name",
            householdId);
    }

    public Map<String, Object> addItem(long householdId, Map<String, Object> body) {
        Long id = db.queryForObject(
            "insert into inventory_item(household_id,name,quantity,unit,location,reorder_level) "
                + "values(?,?,?,?,?,?) returning item_id",
            Long.class, householdId, ApiSupport.text(body.get("name")),
            (int) ApiSupport.longId(body.get("quantity")),
            String.valueOf(body.getOrDefault("unit", "pcs")),
            String.valueOf(body.getOrDefault("location", "")),
            (int) ApiSupport.longId(body.get("reorderLevel")));
        return Map.of("item_id", id);
    }

    public Map<String, Object> editItem(long itemId, Map<String, Object> body) {
        db.update(
            "update inventory_item set name=?,quantity=?,unit=?,location=?,reorder_level=? where item_id=?",
            ApiSupport.text(body.get("name")),
            (int) ApiSupport.longId(body.get("quantity")),
            String.valueOf(body.get("unit")),
            String.valueOf(body.get("location")),
            (int) ApiSupport.longId(body.get("reorderLevel")),
            itemId);
        return Map.of("ok", true);
    }

    @Transactional
    public Map<String, Object> restock(long itemId, Map<String, Object> body) {
        int quantity = (int) ApiSupport.longId(body.get("qtyAdded"));
        if (quantity <= 0) {
            throw ApiSupport.bad("Quantity added must be greater than 0");
        }
        Object expense = body.get("expenseId");
        Long expenseId = (expense == null || expense.toString().isBlank())
            ? null : ApiSupport.longId(expense);
        if (expenseId != null) {
            Integer count = db.queryForObject(
                "select count(*) from expense e join member m on m.member_id=e.paid_by "
                    + "join inventory_item i on i.household_id=m.household_id "
                    + "where e.expense_id=? and i.item_id=?",
                Integer.class, expenseId, itemId);
            if (count == 0) {
                throw ApiSupport.bad("Linked expense not found in this household");
            }
        }
        db.update("insert into restock(item_id,expense_id,qty_added) values(?,?,?)",
            itemId, expenseId, quantity);
        db.update("update inventory_item set quantity=quantity+? where item_id=?",
            quantity, itemId);
        return Map.of("ok", true);
    }

    public List<Map<String, Object>> restocks(long householdId) {
        return db.queryForList(
            "select r.*,i.name item_name from restock r "
                + "join inventory_item i on i.item_id=r.item_id "
                + "where i.household_id=? order by r.restock_id desc limit 20",
            householdId);
    }
}
