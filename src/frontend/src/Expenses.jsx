import { useState } from 'react'
import {
  api,
  Badge,
  CATS,
  field,
  fmtDate,
  fmtTime,
  initials,
  money,
  PageHeader,
  run,
  SPLIT,
  today,
  useLoad,
} from './shared'

const toCents = value => Math.round(Number(value || 0) * 100)

function createEqualSplits(total, memberIds) {
  const totalCents = toCents(total)
  const memberCount = memberIds.length || 1
  const baseAmount = Math.floor(totalCents / memberCount)
  const remainder = totalCents - baseAmount * memberCount

  return memberIds.reduce((splits, memberId, index) => {
    const cents = baseAmount + (index === 0 ? remainder : 0)
    splits[memberId] = (cents / 100).toFixed(2)
    return splits
  }, {})
}

function getMonthRange(month) {
  if (!month) {
    return {}
  }

  const [year, monthNumber] = month.split('-')
  const lastDay = new Date(year, monthNumber, 0).getDate()

  return {
    from: `${month}-01`,
    to: `${month}-${String(lastDay).padStart(2, '0')}`,
  }
}

function buildExpenseQuery(category, month) {
  const params = new URLSearchParams()

  if (category) {
    params.set('category', category)
  }

  const range = getMonthRange(month)
  if (range.from) {
    params.set('from', range.from)
    params.set('to', range.to)
  }

  return params.toString()
}

function AddExpense({ me, members, onDone }) {
  const [form, setForm] = useState({
    description: '',
    category: CATS[0],
    total: '',
    date: today(),
    paidBy: me.member_id,
  })
  const [selectedMemberIds, setSelectedMemberIds] = useState(
    members.map(member => member.member_id),
  )
  const [manualAmounts, setManualAmounts] = useState(null)

  const amounts = manualAmounts || createEqualSplits(form.total, selectedMemberIds)
  const assignedCents = selectedMemberIds.reduce(
    (total, memberId) => total + toCents(amounts[memberId]),
    0,
  )
  const totalCents = toCents(form.total)
  const splitsMatch = totalCents > 0 && assignedCents === totalCents

  const updateForm = (fieldName, value) => {
    setForm(currentForm => ({ ...currentForm, [fieldName]: value }))
  }

  const toggleMember = memberId => {
    setSelectedMemberIds(currentIds =>
      currentIds.includes(memberId)
        ? currentIds.filter(id => id !== memberId)
        : [...currentIds, memberId],
    )
    setManualAmounts(null)
  }

  const saveExpense = () => {
    const expense = {
      paidBy: form.paidBy,
      category: form.category,
      description: form.description,
      totalAmount: form.total,
      expenseDate: form.date,
      splits: selectedMemberIds.map(memberId => ({
        memberId,
        amountOwed: amounts[memberId],
      })),
    }

    run(() => api('/expenses', 'POST', expense), onDone)
  }

  return (
    <>
      <PageHeader
        title="Add Expense"
        sub="Record a new shared bill and split it"
      />

      <div className="card pad">
        <div className="frow">
          {field(
            'Description',
            <input
              value={form.description}
              onChange={event => updateForm('description', event.target.value)}
              placeholder="Weekly groceries"
            />,
          )}
          {field(
            'Category',
            <select
              value={form.category}
              onChange={event => updateForm('category', event.target.value)}
            >
              {CATS.map(category => (
                <option key={category}>{category}</option>
              ))}
            </select>,
          )}
        </div>

        <div className="frow">
          {field(
            'Total amount (₱)',
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={form.total}
              onChange={event => {
                updateForm('total', event.target.value)
                setManualAmounts(null)
              }}
            />,
          )}
          {field(
            'Expense date',
            <input
              type="date"
              value={form.date}
              onChange={event => updateForm('date', event.target.value)}
            />,
          )}
        </div>

        <div className="frow">
          {field(
            'Paid by',
            <select
              value={form.paidBy}
              onChange={event => updateForm('paidBy', event.target.value)}
            >
              {members.map(member => (
                <option key={member.member_id} value={member.member_id}>
                  {member.full_name}
                </option>
              ))}
            </select>,
          )}
          <span />
        </div>
      </div>

      <div className="card tbl">
        <table>
          <thead>
            <tr>
              <th>Split among</th>
              <th className="num">Amount owed (₱)</th>
            </tr>
          </thead>
          <tbody>
            {members.map(member => {
              const isSelected = selectedMemberIds.includes(member.member_id)
              const isPayer = String(member.member_id) === String(form.paidBy)

              return (
                <tr key={member.member_id}>
                  <td>
                    <label className="splitrow">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleMember(member.member_id)}
                      />
                      {member.full_name}
                      {isPayer && ' (payer)'}
                    </label>
                  </td>
                  <td className="num">
                    <input
                      className="amt"
                      type="number"
                      step="0.01"
                      disabled={!isSelected}
                      value={isSelected ? amounts[member.member_id] ?? '' : ''}
                      onChange={event =>
                        setManualAmounts({
                          ...amounts,
                          [member.member_id]: event.target.value,
                        })
                      }
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className={`banner ${splitsMatch ? 'ok' : 'bad'}`}>
        {splitsMatch ? '✓ ' : '✕ '}
        Assigned {money(assignedCents / 100)} of {money(totalCents / 100)}
        {!splitsMatch && ' — splits must add up to the total'}
      </div>

      <div className="acts">
        <button className="btn out" onClick={() => setManualAmounts(null)}>
          Split equally
        </button>
        <button className="btn" disabled={!splitsMatch} onClick={saveExpense}>
          Save expense
        </button>
        <button className="btn out" onClick={() => onDone(false)}>
          Cancel
        </button>
      </div>
    </>
  )
}

function Comments({ me, expenseId, onChange }) {
  const [comments, reloadComments] = useLoad(
    `/expenses/${expenseId}/comments`,
  )
  const [body, setBody] = useState('')
  const [isConcern, setIsConcern] = useState(false)

  const postComment = () => {
    const comment = {
      memberId: me.member_id,
      body,
      isConcern,
    }

    run(
      () => api(`/expenses/${expenseId}/comments`, 'POST', comment),
      () => {
        setBody('')
        setIsConcern(false)
        reloadComments()
        onChange()
      },
    )
  }

  const deleteComment = comment => {
    if (!confirm('Delete your comment?')) {
      return
    }

    run(
      () =>
        api(
          `/comments/${comment.comment_id}?memberId=${me.member_id}`,
          'DELETE',
        ),
      () => {
        reloadComments()
        onChange()
      },
    )
  }

  return (
    <div className="card">
      <div className="chead">
        <h3>Comments {comments ? `(${comments.length})` : ''}</h3>
        <small className="sub">Visible to everyone in the household</small>
      </div>

      {comments && comments.length === 0 && (
        <div className="empty">
          No comments yet. Disagree with your share or spot a mistake? Say it
          here instead of in person.
        </div>
      )}

      {(comments || []).map(comment => (
        <div
          key={comment.comment_id}
          className={`comment${comment.is_concern ? ' concern' : ''}`}
        >
          <div className="av">{initials(comment.full_name)}</div>
          <div className="cbody">
            <div className="cmeta">
              <b>{comment.full_name}</b>
              <Badge kind="info">
                {comment.role === 'owner' ? 'Owner' : 'Member'}
              </Badge>
              {comment.is_concern && (
                <Badge kind="warning">⚠ Concern</Badge>
              )}
              <small>{fmtTime(comment.created_at)}</small>
            </div>
            <div className="ctext">{comment.body}</div>
          </div>
          {comment.member_id === me.member_id && (
            <button
              className="btn sm dng"
              onClick={() => deleteComment(comment)}
            >
              Delete
            </button>
          )}
        </div>
      ))}

      <div className="composer">
        <textarea
          maxLength={500}
          value={body}
          onChange={event => setBody(event.target.value)}
          placeholder="Write a comment or raise a concern about this bill or your split…"
        />
        <div className="row">
          <label className="chk">
            <input
              type="checkbox"
              checked={isConcern}
              onChange={event => setIsConcern(event.target.checked)}
              style={{ height: 'auto' }}
            />
            Flag as a concern
          </label>
          <span>
            <small className="sub">{body.length}/500 </small>
            <button
              className="btn"
              disabled={!body.trim()}
              onClick={postComment}
            >
              Post comment
            </button>
          </span>
        </div>
      </div>
    </div>
  )
}

function ExpenseDetail({ me, expense, onBack, onChange }) {
  const [splits, reloadSplits] = useLoad(
    `/households/${me.household_id}/splits`,
  )
  const expenseSplits = (splits || []).filter(
    split => split.expense_id === expense.expense_id,
  )

  const settleSplit = splitId => {
    run(
      () => api(`/splits/${splitId}/settle`, 'PUT'),
      () => {
        reloadSplits()
        onChange()
      },
    )
  }

  return (
    <>
      <PageHeader
        title={expense.description || expense.category}
        sub="Expense details, splits and discussion"
        action={
          <button className="btn out" onClick={onBack}>
            ‹ Back to expenses
          </button>
        }
      />

      <div className="card summary">
        <div>
          <small>Category</small>
          <b>{expense.category}</b>
        </div>
        <div>
          <small>Paid by</small>
          <b>{expense.paid_by_name}</b>
        </div>
        <div>
          <small>Total amount</small>
          <b>{money(expense.total_amount)}</b>
        </div>
        <div>
          <small>Date</small>
          <b>{fmtDate(expense.expense_date)}</b>
        </div>
      </div>

      <div className="card tbl">
        <table>
          <thead>
            <tr>
              <th>Member</th>
              <th>Owes</th>
              <th className="num">Amount</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {expenseSplits.map(split => (
              <tr key={split.split_id}>
                <td>{split.debtor}</td>
                <td>{split.creditor}</td>
                <td className="num">{money(split.amount_owed)}</td>
                <td>
                  <Badge kind={split.is_settled ? 'success' : 'warning'}>
                    {split.is_settled ? 'Settled' : 'Unsettled'}
                  </Badge>
                </td>
                <td>
                  {!split.is_settled && (
                    <button
                      className="btn sm out"
                      onClick={() => settleSplit(split.split_id)}
                    >
                      Mark settled
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {splits && expenseSplits.length === 0 && (
              <tr>
                <td colSpan={5} className="empty">
                  Nothing to settle — the payer covers their own share.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Comments
        me={me}
        expenseId={expense.expense_id}
        onChange={onChange}
      />
    </>
  )
}

function ExpenseList({ expenses, balances, search, category, month, onSearch, onCategory, onMonth, onAdd, onView }) {
  const filteredExpenses = (expenses || []).filter(expense =>
    `${expense.description}${expense.category}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  )

  return (
    <>
      <PageHeader
        title="Expenses"
        sub="Record, categorize and split shared bills"
        action={
          <button className="btn" onClick={onAdd}>
            + Add Expense
          </button>
        }
      />

      <div className="card pad" style={{ padding: 16 }}>
        <b>Who owes whom</b>
        {!balances || balances.length === 0 ? (
          <div className="sub" style={{ marginTop: 6 }}>
            All settled up.
          </div>
        ) : (
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            {balances.map((balance, index) => (
              <li key={index}>
                <b>{balance.debtor}</b> owes <b>{balance.creditor}</b>{' '}
                {money(balance.amount)}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="filters">
        <input
          className="grow"
          placeholder="Search expenses…"
          value={search}
          onChange={event => onSearch(event.target.value)}
        />
        <select
          value={category}
          onChange={event => onCategory(event.target.value)}
        >
          <option value="">All categories</option>
          {CATS.map(expenseCategory => (
            <option key={expenseCategory}>{expenseCategory}</option>
          ))}
        </select>
        <input
          type="month"
          value={month}
          onChange={event => onMonth(event.target.value)}
        />
      </div>

      <div className="card tbl">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Expense</th>
              <th>Category</th>
              <th>Paid by</th>
              <th className="num">Total</th>
              <th>Split status</th>
              <th>Comments</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredExpenses.map(expense => (
              <tr key={expense.expense_id}>
                <td>{fmtDate(expense.expense_date)}</td>
                <td>{expense.description}</td>
                <td>{expense.category}</td>
                <td>{expense.paid_by_name}</td>
                <td className="num">{money(expense.total_amount)}</td>
                <td>
                  <Badge kind={SPLIT[expense.split_status]}>
                    {expense.split_status}
                  </Badge>
                </td>
                <td>
                  {Number(expense.comment_count) > 0 ? (
                    <>
                      💬 {expense.comment_count}{' '}
                      {Number(expense.concern_count) > 0 && (
                        <Badge kind="warning">⚠ {expense.concern_count}</Badge>
                      )}
                    </>
                  ) : (
                    <span className="sub">—</span>
                  )}
                </td>
                <td>
                  <button
                    className="btn sm out"
                    onClick={() => onView(expense)}
                  >
                    View
                  </button>
                </td>
              </tr>
            ))}
            {expenses && filteredExpenses.length === 0 && (
              <tr>
                <td colSpan={8} className="empty">
                  No expenses found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <span className="sub">
        Showing {filteredExpenses.length} expense(s)
      </span>
    </>
  )
}

export function Expenses({ me, start }) {
  const householdId = me.household_id
  const [view, setView] = useState(start === 'add' ? 'add' : 'list')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [month, setMonth] = useState('')

  const query = buildExpenseQuery(category, month)
  const [expenses, reloadExpenses] = useLoad(
    `/households/${householdId}/expenses?${query}`,
  )
  const [members] = useLoad(`/households/${householdId}/members`)
  const [balances, reloadBalances] = useLoad(
    `/households/${householdId}/balances`,
  )

  const refreshExpenses = () => {
    reloadExpenses()
    reloadBalances()
  }

  if (view === 'add') {
    if (!members) {
      return <p>Loading…</p>
    }

    return (
      <AddExpense
        me={me}
        members={members}
        onDone={saved => {
          setView('list')
          if (saved !== false) {
            refreshExpenses()
          }
        }}
      />
    )
  }

  if (typeof view === 'object') {
    return (
      <ExpenseDetail
        me={me}
        expense={view}
        onBack={() => {
          setView('list')
          refreshExpenses()
        }}
        onChange={refreshExpenses}
      />
    )
  }

  return (
    <ExpenseList
      expenses={expenses}
      balances={balances}
      search={search}
      category={category}
      month={month}
      onSearch={setSearch}
      onCategory={setCategory}
      onMonth={setMonth}
      onAdd={() => setView('add')}
      onView={setView}
    />
  )
}
