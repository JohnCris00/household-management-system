package com.hms;

import java.math.BigDecimal;
import java.sql.Date;
import java.util.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "${cors.origin}")
public class Api {
    private final JdbcTemplate db;
    private final BCryptPasswordEncoder enc = new BCryptPasswordEncoder();
    public Api(JdbcTemplate db) { this.db = db; }


    static ResponseStatusException bad(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }
    static ResponseStatusException forbidden(String m) { return new ResponseStatusException(HttpStatus.FORBIDDEN, m); }
    static BigDecimal dec(Object o) { try { return new BigDecimal(o.toString()); } catch (Exception e) { throw bad("Invalid number"); } }
    static long lng(Object o) { try { return Long.parseLong(o.toString()); } catch (Exception e) { throw bad("Invalid id"); } }
    static String str(Object o) { if (o == null || o.toString().isBlank()) throw bad("Missing required field"); return o.toString().trim(); }
    static boolean has(String s) { return s != null && !s.isBlank(); }
    static Date date(Object o) { try { return Date.valueOf(str(o)); } catch (IllegalArgumentException e) { throw bad("Invalid date"); } }

    // ---------- ACC-01 / ACC-02 / ACC-03 ----------
    private Map<String, Object> addMember(long hid, Map<String, Object> b, String role) {
        String pw = str(b.get("password"));
        if (pw.length() < 6) throw bad("Password must be at least 6 characters");
        try {
            return db.queryForMap("insert into member(household_id,full_name,email,role,password_hash) values(?,?,?,?,?) "
                + "returning member_id,household_id,full_name,email,role",
                hid, str(b.get("fullName")), str(b.get("email")).toLowerCase(), role, enc.encode(pw));
        } catch (DuplicateKeyException e) { throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered"); }
    }

    @PostMapping("/auth/register") @Transactional
    public Map<String, Object> register(@RequestBody Map<String, Object> b) {
        Long hid = db.queryForObject("insert into household(name,address) values(?,?) returning household_id",
            Long.class, str(b.get("householdName")), String.valueOf(b.getOrDefault("address", "")));
        return addMember(hid, b, "owner");
    }

    @PostMapping("/auth/login")
    public Map<String, Object> login(@RequestBody Map<String, Object> b) {
        List<Map<String, Object>> r = db.queryForList("select * from member where email=?", str(b.get("email")).toLowerCase());
        if (r.isEmpty() || r.get(0).get("password_hash") == null
            || !enc.matches(str(b.get("password")), (String) r.get(0).get("password_hash")))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Wrong email or password");
        Map<String, Object> m = new HashMap<>(r.get(0)); m.remove("password_hash"); return m;
    }

    @GetMapping("/households/{hid}/members")
    public List<Map<String, Object>> members(@PathVariable long hid) {
        return db.queryForList("select member_id,household_id,full_name,email,role from member where household_id=? order by member_id", hid);
    }

    private void requireOwner(long hid, Object requester) {
        Integer n = db.queryForObject("select count(*) from member where member_id=? and household_id=? and role='owner'", Integer.class, lng(requester), hid);
        if (n == 0) throw forbidden("Only owners can manage members");
    }

    @PostMapping("/households/{hid}/members")
    public Map<String, Object> addMember(@PathVariable long hid, @RequestBody Map<String, Object> b) {
        requireOwner(hid, b.get("requesterId")); return addMember(hid, b, "member");
    }

    @DeleteMapping("/households/{hid}/members/{id}")
    public Map<String, Object> removeMember(@PathVariable long hid, @PathVariable long id, @RequestParam long requesterId) {
        requireOwner(hid, requesterId);
        if (id == requesterId) throw bad("Owner cannot remove themselves");
        try { db.update("delete from member where member_id=? and household_id=?", id, hid); }
        catch (DataIntegrityViolationException e) { throw new ResponseStatusException(HttpStatus.CONFLICT, "Member still has expenses or chores"); }
        return Map.of("ok", true);
    }

    // ---------- EXP-01..04 ----------
    @GetMapping("/households/{hid}/expenses")
    public List<Map<String, Object>> expenses(@PathVariable long hid, @RequestParam(required = false) String category,
            @RequestParam(required = false) String from, @RequestParam(required = false) String to) {
        StringBuilder q = new StringBuilder("select e.*, m.full_name paid_by_name, "
            + "(select count(*) from expense_comment c where c.expense_id=e.expense_id) comment_count, "
            + "(select count(*) from expense_comment c where c.expense_id=e.expense_id and c.is_concern) concern_count, "
            + "(select case when count(*)=0 then 'Unsplit' when count(*) filter (where not s.is_settled)=0 then 'Settled' "
            + "when count(*) filter (where s.is_settled)=0 then 'Unsettled' else 'Partial' end "
            + "from expense_split s where s.expense_id=e.expense_id and s.member_id<>e.paid_by) split_status "
            + "from expense e join member m on m.member_id=e.paid_by where m.household_id=?");
        List<Object> a = new ArrayList<>(); a.add(hid);
        if (has(category)) { q.append(" and e.category=?"); a.add(category); }
        if (has(from)) { q.append(" and e.expense_date>=?"); a.add(date(from)); }
        if (has(to)) { q.append(" and e.expense_date<=?"); a.add(date(to)); }
        return db.queryForList(q.append(" order by e.expense_date desc, e.expense_id desc").toString(), a.toArray());
    }

    @PostMapping("/expenses") @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, Object> createExpense(@RequestBody Map<String, Object> b) {
        BigDecimal total = dec(b.get("totalAmount"));
        if (total.signum() <= 0) throw bad("Amount must be greater than 0");
        List<Map<String, Object>> splits = (List<Map<String, Object>>) b.get("splits");
        if (splits == null || splits.isEmpty()) throw bad("Pick at least one member to split with");
        BigDecimal sum = splits.stream().map(s -> dec(s.get("amountOwed"))).reduce(BigDecimal.ZERO, BigDecimal::add);
        if (sum.compareTo(total) != 0) throw bad("Splits (" + sum + ") must sum to the total (" + total + ")");
        long payer = lng(b.get("paidBy"));
        Long id = db.queryForObject("insert into expense(paid_by,category,description,total_amount,expense_date) values(?,?,?,?,?) returning expense_id",
            Long.class, payer, str(b.get("category")), String.valueOf(b.getOrDefault("description", "")), total, date(b.get("expenseDate")));
        Set<Long> seen = new HashSet<>();
        for (Map<String, Object> s : splits) {
            long mid = lng(s.get("memberId"));
            if (!seen.add(mid)) throw bad("One split per member");
            db.update("insert into expense_split(expense_id,member_id,amount_owed,is_settled) values(?,?,?,?)",
                id, mid, dec(s.get("amountOwed")), mid == payer); // payer's own share needs no settling
        }
        return Map.of("expense_id", id);
    }

    @GetMapping("/households/{hid}/splits")
    public List<Map<String, Object>> splits(@PathVariable long hid) {
        return db.queryForList("select s.split_id, s.expense_id, s.amount_owed, s.is_settled, e.description, e.category, e.expense_date, "
            + "d.full_name debtor, c.full_name creditor, s.member_id debtor_id, e.paid_by creditor_id "
            + "from expense_split s join expense e on e.expense_id=s.expense_id "
            + "join member d on d.member_id=s.member_id join member c on c.member_id=e.paid_by "
            + "where d.household_id=? and s.member_id<>e.paid_by order by s.is_settled, s.split_id desc", hid);
    }

    @PutMapping("/splits/{id}/settle")
    public Map<String, Object> settle(@PathVariable long id) {
        db.update("update expense_split set is_settled=true where split_id=?", id); return Map.of("ok", true);
    }

    @GetMapping("/households/{hid}/balances")
    public List<Map<String, Object>> balances(@PathVariable long hid) {
        Map<Long, String> names = new HashMap<>();
        members(hid).forEach(m -> names.put(((Number) m.get("member_id")).longValue(), (String) m.get("full_name")));
        Map<String, BigDecimal> net = new TreeMap<>(); // key "lo|hi" -> amount lo owes hi (negative = hi owes lo)
        for (Map<String, Object> r : db.queryForList("select s.member_id d, e.paid_by c, s.amount_owed a from expense_split s "
                + "join expense e on e.expense_id=s.expense_id join member m on m.member_id=e.paid_by "
                + "where m.household_id=? and not s.is_settled and s.member_id<>e.paid_by", hid)) {
            long d = ((Number) r.get("d")).longValue(), c = ((Number) r.get("c")).longValue();
            BigDecimal a = (BigDecimal) r.get("a");
            net.merge(Math.min(d, c) + "|" + Math.max(d, c), d < c ? a : a.negate(), BigDecimal::add);
        }
        List<Map<String, Object>> out = new ArrayList<>();
        net.forEach((k, v) -> {
            if (v.signum() == 0) return;
            String[] p = k.split("\\|"); long lo = Long.parseLong(p[0]), hi = Long.parseLong(p[1]);
            long debtor = v.signum() > 0 ? lo : hi, creditor = v.signum() > 0 ? hi : lo;
            out.add(Map.of("debtor", names.get(debtor), "creditor", names.get(creditor), "amount", v.abs()));
        });
        return out;
    }

    // ---------- CHR-01..04 ----------
    @GetMapping("/households/{hid}/chores")
    public List<Map<String, Object>> chores(@PathVariable long hid, @RequestParam(required = false) String status) {
        String q = "select c.*, a.full_name assignee_name, v.full_name verifier_name from chore c "
            + "join member a on a.member_id=c.assigned_to left join member v on v.member_id=c.verified_by where a.household_id=?"
            + (has(status) ? " and c.status=?" : "") + " order by c.due_date";
        return has(status) ? db.queryForList(q, hid, status) : db.queryForList(q, hid);
    }

    @PostMapping("/chores")
    public Map<String, Object> createChore(@RequestBody Map<String, Object> b) {
        Long id = db.queryForObject("insert into chore(title,assigned_to,due_date) values(?,?,?) returning chore_id",
            Long.class, str(b.get("title")), lng(b.get("assignedTo")), date(b.get("dueDate")));
        return Map.of("chore_id", id);
    }

    @PutMapping("/chores/{id}/done")
    public Map<String, Object> done(@PathVariable long id, @RequestBody Map<String, Object> b) {
        if (db.update("update chore set status='Done' where chore_id=? and assigned_to=? and status='Pending'", id, lng(b.get("memberId"))) == 0)
            throw forbidden("Only the assignee can mark a pending chore as done");
        return Map.of("ok", true);
    }

    @PutMapping("/chores/{id}/verify")
    public Map<String, Object> verify(@PathVariable long id, @RequestBody Map<String, Object> b) {
        long me = lng(b.get("memberId"));
        int u = Boolean.parseBoolean(String.valueOf(b.get("approve")))
            ? db.update("update chore set status='Verified', verified_by=? where chore_id=? and status='Done' and assigned_to<>?", me, id, me)
            : db.update("update chore set status='Pending', verified_by=null where chore_id=? and status='Done' and assigned_to<>?", id, me);
        if (u == 0) throw forbidden("A different member must verify a chore that is marked done");
        return Map.of("ok", true);
    }

    // ---------- INV-01..03 ----------
    @GetMapping("/households/{hid}/items")
    public List<Map<String, Object>> items(@PathVariable long hid) {
        return db.queryForList("select *, (quantity <= reorder_level) as low_stock from inventory_item where household_id=? order by name", hid);
    }

    @PostMapping("/households/{hid}/items")
    public Map<String, Object> addItem(@PathVariable long hid, @RequestBody Map<String, Object> b) {
        Long id = db.queryForObject("insert into inventory_item(household_id,name,quantity,unit,location,reorder_level) values(?,?,?,?,?,?) returning item_id",
            Long.class, hid, str(b.get("name")), (int) lng(b.get("quantity")), String.valueOf(b.getOrDefault("unit", "pcs")),
            String.valueOf(b.getOrDefault("location", "")), (int) lng(b.get("reorderLevel")));
        return Map.of("item_id", id);
    }

    @PutMapping("/items/{id}")
    public Map<String, Object> editItem(@PathVariable long id, @RequestBody Map<String, Object> b) {
        db.update("update inventory_item set name=?, quantity=?, unit=?, location=?, reorder_level=? where item_id=?",
            str(b.get("name")), (int) lng(b.get("quantity")), String.valueOf(b.get("unit")), String.valueOf(b.get("location")), (int) lng(b.get("reorderLevel")), id);
        return Map.of("ok", true);
    }

    @PostMapping("/items/{id}/restock") @Transactional
    public Map<String, Object> restock(@PathVariable long id, @RequestBody Map<String, Object> b) {
        int qty = (int) lng(b.get("qtyAdded"));
        if (qty <= 0) throw bad("Quantity added must be greater than 0");
        Object ex = b.get("expenseId"); Long eid = (ex == null || ex.toString().isBlank()) ? null : lng(ex);
        if (eid != null && db.queryForObject("select count(*) from expense e join member m on m.member_id=e.paid_by "
                + "join inventory_item i on i.household_id=m.household_id where e.expense_id=? and i.item_id=?", Integer.class, eid, id) == 0)
            throw bad("Linked expense not found in this household");
        db.update("insert into restock(item_id,expense_id,qty_added) values(?,?,?)", id, eid, qty);
        db.update("update inventory_item set quantity=quantity+? where item_id=?", qty, id);
        return Map.of("ok", true);
    }

    @GetMapping("/households/{hid}/restocks")
    public List<Map<String, Object>> restocks(@PathVariable long hid) {
        return db.queryForList("select r.*, i.name item_name from restock r join inventory_item i on i.item_id=r.item_id "
            + "where i.household_id=? order by r.restock_id desc limit 20", hid);
    }

    // ---------- RPT-01 ----------
    @GetMapping("/households/{hid}/dashboard")
    public Map<String, Object> dashboard(@PathVariable long hid, @RequestParam long memberId) {
        Map<String, Object> m = new HashMap<>();
        m.put("i_owe", db.queryForObject("select coalesce(sum(s.amount_owed),0) from expense_split s join expense e on e.expense_id=s.expense_id "
            + "where s.member_id=? and e.paid_by<>? and not s.is_settled", BigDecimal.class, memberId, memberId));
        m.put("owed_to_me", db.queryForObject("select coalesce(sum(s.amount_owed),0) from expense_split s join expense e on e.expense_id=s.expense_id "
            + "where e.paid_by=? and s.member_id<>? and not s.is_settled", BigDecimal.class, memberId, memberId));
        m.put("chores", db.queryForList("select * from chore where assigned_to=? and status<>'Verified' and due_date<=current_date+7 order by due_date", memberId));
        m.put("to_verify", db.queryForObject("select count(*) from chore c join member a on a.member_id=c.assigned_to "
            + "where a.household_id=? and c.status='Done' and c.assigned_to<>?", Integer.class, hid, memberId));
        m.put("low_stock", db.queryForObject("select count(*) from inventory_item where household_id=? and quantity<=reorder_level", Integer.class, hid));
        return m;
    }

    // ---------- Household info ----------
    @GetMapping("/households/{hid}")
    public Map<String, Object> household(@PathVariable long hid) {
        return db.queryForMap("select household_id, name, address from household where household_id=?", hid);
    }

    // ---------- EXP-05: comments on an expense (raise a concern without confronting anyone) ----------
    @GetMapping("/expenses/{id}/comments")
    public List<Map<String, Object>> comments(@PathVariable long id) {
        return db.queryForList("select c.comment_id, c.member_id, c.body, c.is_concern, c.created_at, m.full_name, m.role "
            + "from expense_comment c join member m on m.member_id=c.member_id where c.expense_id=? order by c.created_at, c.comment_id", id);
    }

    @PostMapping("/expenses/{id}/comments")
    public Map<String, Object> addComment(@PathVariable long id, @RequestBody Map<String, Object> b) {
        long mid = lng(b.get("memberId"));
        String body = str(b.get("body"));
        if (body.length() > 500) throw bad("Comment is too long (max 500 characters)");
        Integer ok = db.queryForObject("select count(*) from expense e join member p on p.member_id=e.paid_by "
            + "join member m on m.household_id=p.household_id where e.expense_id=? and m.member_id=?", Integer.class, id, mid);
        if (ok == 0) throw forbidden("Only members of this household can comment on this expense");
        Long cid = db.queryForObject("insert into expense_comment(expense_id,member_id,body,is_concern) values(?,?,?,?) returning comment_id",
            Long.class, id, mid, body, Boolean.parseBoolean(String.valueOf(b.getOrDefault("isConcern", "false"))));
        return Map.of("comment_id", cid);
    }

    @DeleteMapping("/comments/{cid}")
    public Map<String, Object> deleteComment(@PathVariable long cid, @RequestParam long memberId) {
        if (db.update("delete from expense_comment where comment_id=? and member_id=?", cid, memberId) == 0)
            throw forbidden("You can only delete your own comments");
        return Map.of("ok", true);
    }
}
