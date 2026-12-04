package com.hms;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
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
    private final JdbcTemplate db;

    public ExpenseController(JdbcTemplate db) {
        this.db = db;
    }

    @GetMapping("/households/{hid}/expenses")
    public List<Map<String, Object>> expenses(@PathVariable long hid,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to) {
        StringBuilder query = new StringBuilder("select e.*, m.full_name paid_by_name, "
                + "(select count(*) from expense_comment c where c.expense_id=e.expense_id) comment_count, "
                + "(select count(*) from expense_comment c where c.expense_id=e.expense_id and c.is_concern) concern_count, "
                + "(select case when count(*)=0 then 'Unsplit' when count(*) filter (where not s.is_settled)=0 then 'Settled' "
                + "when count(*) filter (where s.is_settled)=0 then 'Unsettled' else 'Partial' end "
                + "from expense_split s where s.expense_id=e.expense_id and s.member_id<>e.paid_by) split_status "
                + "from expense e join member m on m.member_id=e.paid_by where m.household_id=?");
        List<Object> args = new ArrayList<>();
        args.add(hid);
        if (Api.has(category)) {
            query.append(" and e.category=?");
            args.add(category);
        }
        if (Api.has(from)) {
            query.append(" and e.expense_date>=?");
            args.add(Api.date(from));
        }
        if (Api.has(to)) {
            query.append(" and e.expense_date<=?");
            args.add(Api.date(to));
        }
        return db.queryForList(query.append(" order by e.expense_date desc, e.expense_id desc").toString(), args.toArray());
    }

    @PostMapping("/expenses")
    @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, Object> createExpense(@RequestBody Map<String, Object> body) {
        BigDecimal total = Api.dec(body.get("totalAmount"));
        if (total.signum() <= 0) {
            throw Api.bad("Amount must be greater than 0");
        }
        List<Map<String, Object>> splits = (List<Map<String, Object>>) body.get("splits");
        if (splits == null || splits.isEmpty()) {
            throw Api.bad("Pick at least one member to split with");
        }
        BigDecimal sum = splits.stream().map(split -> Api.dec(split.get("amountOwed")))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (sum.compareTo(total) != 0) {
            throw Api.bad("Splits (" + sum + ") must sum to the total (" + total + ")");
        }

        long payer = Api.lng(body.get("paidBy"));
        Long expenseId = db.queryForObject("insert into expense(paid_by,category,description,total_amount,expense_date) values(?,?,?,?,?) returning expense_id",
                Long.class, payer, Api.str(body.get("category")),
                String.valueOf(body.getOrDefault("description", "")), total, Api.date(body.get("expenseDate")));

        Set<Long> seen = new HashSet<>();
        for (Map<String, Object> split : splits) {
            long memberId = Api.lng(split.get("memberId"));
            if (!seen.add(memberId)) {
                throw Api.bad("One split per member");
            }
            db.update("insert into expense_split(expense_id,member_id,amount_owed,is_settled) values(?,?,?,?)",
                    expenseId, memberId, Api.dec(split.get("amountOwed")), memberId == payer);
        }
        return Map.of("expense_id", expenseId);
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
        db.update("update expense_split set is_settled=true where split_id=?", id);
        return Map.of("ok", true);
    }

    @GetMapping("/households/{hid}/balances")
    public List<Map<String, Object>> balances(@PathVariable long hid) {
        Map<Long, String> names = new HashMap<>();
        db.queryForList("select member_id, full_name from member where household_id=? order by member_id", hid)
                .forEach(member -> names.put(((Number) member.get("member_id")).longValue(), (String) member.get("full_name")));

        Map<String, BigDecimal> net = new TreeMap<>();
        for (Map<String, Object> row : db.queryForList("select s.member_id d, e.paid_by c, s.amount_owed a from expense_split s "
                + "join expense e on e.expense_id=s.expense_id join member m on m.member_id=e.paid_by "
                + "where m.household_id=? and not s.is_settled and s.member_id<>e.paid_by", hid)) {
            long debtor = ((Number) row.get("d")).longValue();
            long creditor = ((Number) row.get("c")).longValue();
            BigDecimal amount = (BigDecimal) row.get("a");
            net.merge(Math.min(debtor, creditor) + "|" + Math.max(debtor, creditor),
                    debtor < creditor ? amount : amount.negate(), BigDecimal::add);
        }

        List<Map<String, Object>> output = new ArrayList<>();
        net.forEach((key, value) -> {
            if (value.signum() == 0) return;
            String[] pair = key.split("\\|");
            long low = Long.parseLong(pair[0]);
            long high = Long.parseLong(pair[1]);
            long actualDebtor = value.signum() > 0 ? low : high;
            long actualCreditor = value.signum() > 0 ? high : low;
            output.add(Map.of("debtor", names.get(actualDebtor), "creditor", names.get(actualCreditor), "amount", value.abs()));
        });
        return output;
    }
}
