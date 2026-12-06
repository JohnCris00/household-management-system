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
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = {"${cors.origin}", "http://127.0.0.1:5173"})
public class InventoryController {
    private final InventoryService inventory;

    public InventoryController(InventoryService inventory) {
        this.inventory = inventory;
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
}
