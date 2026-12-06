package com.hms;

import java.math.BigDecimal;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ExpenseService {
    private final JdbcTemplate db;

    public ExpenseService(JdbcTemplate db) {
        this.db = db;
    }

    public List<Map<String, Object>> list(long householdId, String category, String from, String to) {
        StringBuilder query = new StringBuilder(
            "select e.*,m.full_name paid_by_name,"
                + "(select count(*) from expense_comment c where c.expense_id=e.expense_id) comment_count,"
                + "(select count(*) from expense_comment c where c.expense_id=e.expense_id and c.is_concern) concern_count,"
                + "(select case when count(*)=0 then 'Unsplit' "
                + "when count(*) filter (where not s.is_settled)=0 then 'Settled' "
                + "when count(*) filter (where s.is_settled)=0 then 'Unsettled' else 'Partial' end "
                + "from expense_split s where s.expense_id=e.expense_id and s.member_id<>e.paid_by) split_status "
                + "from expense e join member m on m.member_id=e.paid_by where m.household_id=?");
        List<Object> args = new ArrayList<>();
        args.add(householdId);
        if (ApiSupport.has(category)) {
            query.append(" and e.category=?");
            args.add(category);
        }
        if (ApiSupport.has(from)) {
            query.append(" and e.expense_date>=?");
            args.add(ApiSupport.date(from));
        }
        if (ApiSupport.has(to)) {
            query.append(" and e.expense_date<=?");
            args.add(ApiSupport.date(to));
        }
        query.append(" order by e.expense_date desc,e.expense_id desc");
        return db.queryForList(query.toString(), args.toArray());
    }

    @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, Object> create(Map<String, Object> body) {
        BigDecimal total = ApiSupport.decimal(body.get("totalAmount"));
        if (total.signum() <= 0) {
            throw ApiSupport.bad("Amount must be greater than 0");
        }
        List<Map<String, Object>> splits =
            (List<Map<String, Object>>) body.get("splits");
        if (splits == null || splits.isEmpty()) {
            throw ApiSupport.bad("Pick at least one member to split with");
        }
        BigDecimal sum = splits.stream()
            .map(split -> ApiSupport.decimal(split.get("amountOwed")))
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (sum.compareTo(total) != 0) {
            throw ApiSupport.bad("Splits (" + sum + ") must sum to the total (" + total + ")");
        }
        long payerId = ApiSupport.longId(body.get("paidBy"));
        Long expenseId = db.queryForObject(
            "insert into expense(paid_by,category,description,total_amount,expense_date) "
                + "values(?,?,?,?,?) returning expense_id",
            Long.class, payerId, ApiSupport.text(body.get("category")),
            String.valueOf(body.getOrDefault("description", "")),
            total, ApiSupport.date(body.get("expenseDate")));
        Set<Long> seen = new HashSet<>();
        for (Map<String, Object> split : splits) {
            long memberId = ApiSupport.longId(split.get("memberId"));
            if (!seen.add(memberId)) {
                throw ApiSupport.bad("One split per member");
            }
            db.update(
                "insert into expense_split(expense_id,member_id,amount_owed,is_settled) values(?,?,?,?)",
                expenseId, memberId, ApiSupport.decimal(split.get("amountOwed")),
                memberId == payerId);
        }
        return Map.of("expense_id", expenseId);
    }

    public List<Map<String, Object>> splits(long householdId) {
        return db.queryForList(
            "select s.split_id,s.expense_id,s.amount_owed,s.is_settled,"
                + "e.description,e.category,e.expense_date,"
                + "d.full_name debtor,c.full_name creditor,"
                + "s.member_id debtor_id,e.paid_by creditor_id "
                + "from expense_split s join expense e on e.expense_id=s.expense_id "
                + "join member d on d.member_id=s.member_id "
                + "join member c on c.member_id=e.paid_by "
                + "where d.household_id=? and s.member_id<>e.paid_by "
                + "order by s.is_settled,s.split_id desc",
            householdId);
    }

    public Map<String, Object> settle(long splitId) {
        db.update("update expense_split set is_settled=true where split_id=?", splitId);
        return Map.of("ok", true);
    }

    public List<Map<String, Object>> balances(long householdId) {
        Map<Long, String> names = new HashMap<>();
        db.queryForList(
            "select member_id,full_name from member where household_id=?", householdId)
            .forEach(member -> names.put(
                ((Number) member.get("member_id")).longValue(),
                (String) member.get("full_name")));
        Map<String, BigDecimal> net = new TreeMap<>();
        List<Map<String, Object>> rows = db.queryForList(
            "select s.member_id d,e.paid_by c,s.amount_owed a "
                + "from expense_split s join expense e on e.expense_id=s.expense_id "
                + "join member m on m.member_id=e.paid_by "
                + "where m.household_id=? and not s.is_settled and s.member_id<>e.paid_by",
            householdId);
        for (Map<String, Object> row : rows) {
            long debtor = ((Number) row.get("d")).longValue();
            long creditor = ((Number) row.get("c")).longValue();
            BigDecimal amount = (BigDecimal) row.get("a");
            String key = Math.min(debtor, creditor) + "|" + Math.max(debtor, creditor);
            net.merge(key, debtor < creditor ? amount : amount.negate(), BigDecimal::add);
        }
        List<Map<String, Object>> balances = new ArrayList<>();
        net.forEach((key, amount) -> {
            if (amount.signum() == 0) return;
            String[] pair = key.split("\\|");
            long low = Long.parseLong(pair[0]);
            long high = Long.parseLong(pair[1]);
            long debtor = amount.signum() > 0 ? low : high;
            long creditor = amount.signum() > 0 ? high : low;
            balances.add(Map.of(
                "debtor", names.get(debtor),
                "creditor", names.get(creditor),
                "amount", amount.abs()));
        });
        return balances;
    }

    public List<Map<String, Object>> comments(long expenseId) {
        return db.queryForList(
            "select c.comment_id,c.member_id,c.body,c.is_concern,c.created_at,"
                + "m.full_name,m.role from expense_comment c "
                + "join member m on m.member_id=c.member_id "
                + "where c.expense_id=? order by c.created_at,c.comment_id",
            expenseId);
    }

    public Map<String, Object> addComment(long expenseId, Map<String, Object> body) {
        long memberId = ApiSupport.longId(body.get("memberId"));
        String text = ApiSupport.text(body.get("body"));
        if (text.length() > 500) {
            throw ApiSupport.bad("Comment is too long (max 500 characters)");
        }
        Integer count = db.queryForObject(
            "select count(*) from expense e join member payer on payer.member_id=e.paid_by "
                + "join member m on m.household_id=payer.household_id "
                + "where e.expense_id=? and m.member_id=?",
            Integer.class, expenseId, memberId);
        if (count == 0) {
            throw ApiSupport.forbidden("Only members of this household can comment on this expense");
        }
        Long commentId = db.queryForObject(
            "insert into expense_comment(expense_id,member_id,body,is_concern) "
                + "values(?,?,?,?) returning comment_id",
            Long.class, expenseId, memberId, text,
            Boolean.parseBoolean(String.valueOf(body.getOrDefault("isConcern", "false"))));
        return Map.of("comment_id", commentId);
    }

    public Map<String, Object> deleteComment(long commentId, long memberId) {
        if (db.update(
            "delete from expense_comment where comment_id=? and member_id=?",
            commentId, memberId) == 0) {
            throw ApiSupport.forbidden("You can only delete your own comments");
        }
        return Map.of("ok", true);
    }
}
