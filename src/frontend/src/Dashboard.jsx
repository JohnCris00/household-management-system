import {
  Badge,
  CHORE,
  fmtDate,
  money,
  PageHeader,
  SPLIT,
  useLoad,
} from './shared'

function DashboardStat({ label, value, detail }) {
  return (
    <div className="card stat">
      <small>{label}</small>
      <b>{value}</b>
      <small>{detail}</small>
    </div>
  )
}

function RecentExpenses({ expenses, go }) {
  return (
    <div className="card">
      <div className="chead">
        <h3>Recent expenses</h3>
        <button className="link" onClick={() => go('Expenses')}>
          View all
        </button>
      </div>

      {(expenses || []).slice(0, 3).map(expense => (
        <div className="lrow" key={expense.expense_id}>
          <div>
            {expense.description || expense.category}
            <br />
            <small>
              Paid by {expense.paid_by_name} · {fmtDate(expense.expense_date)}
            </small>
          </div>
          <div className="right">
            <span>{money(expense.total_amount)}</span>
            <Badge kind={SPLIT[expense.split_status]}>
              {expense.split_status}
            </Badge>
          </div>
        </div>
      ))}

      {expenses && expenses.length === 0 && (
        <div className="empty">No expenses yet.</div>
      )}
    </div>
  )
}

function UpcomingChores({ chores, go }) {
  const openChores = (chores || [])
    .filter(chore => chore.status !== 'Verified')
    .slice(0, 3)

  return (
    <div className="card">
      <div className="chead">
        <h3>Chores this week</h3>
        <button className="link" onClick={() => go('Chores')}>
          View all
        </button>
      </div>

      {openChores.map(chore => (
        <div className="lrow" key={chore.chore_id}>
          <div>
            {chore.title}
            <br />
            <small>
              {chore.assignee_name} · {fmtDate(chore.due_date)}
            </small>
          </div>
          <Badge kind={CHORE[chore.status][0]}>
            {CHORE[chore.status][1]}
          </Badge>
        </div>
      ))}

      {chores && openChores.length === 0 && (
        <div className="empty">Nothing pending. 🎉</div>
      )}
    </div>
  )
}

export function Dashboard({ me, go }) {
  const householdId = me.household_id
  const [dashboard] = useLoad(
    `/households/${householdId}/dashboard?memberId=${me.member_id}`,
  )
  const [household] = useLoad(`/households/${householdId}`)
  const [members] = useLoad(`/households/${householdId}/members`)
  const [expenses] = useLoad(`/households/${householdId}/expenses`)
  const [chores] = useLoad(`/households/${householdId}/chores`)

  if (!dashboard) {
    return <p>Loading…</p>
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        sub={`${household?.name || ''} · ${members?.length || 0} members`}
        action={
          <button className="btn" onClick={() => go('Expenses', 'add')}>
            + Add Expense
          </button>
        }
      />

      <div className="stats">
        <DashboardStat
          label="You owe"
          value={money(dashboard.i_owe)}
          detail="To housemates"
        />
        <DashboardStat
          label="Owed to you"
          value={money(dashboard.owed_to_me)}
          detail="From housemates"
        />
        <DashboardStat
          label="Chores to verify"
          value={dashboard.to_verify}
          detail="Awaiting your approval"
        />
        <DashboardStat
          label="Low-stock items"
          value={dashboard.low_stock}
          detail="At or below reorder level"
        />
      </div>

      {dashboard.low_stock > 0 && (
        <div className="banner">
          ⚠ {dashboard.low_stock} item(s) are at or below their minimum reorder
          level.
        </div>
      )}

      <div className="cols">
        <RecentExpenses expenses={expenses} go={go} />
        <UpcomingChores chores={chores} go={go} />
      </div>
    </>
  )
}
