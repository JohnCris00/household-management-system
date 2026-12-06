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
public class ChoreController {
    private final ChoreService chores;

    public ChoreController(ChoreService chores) {
        this.chores = chores;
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
}
