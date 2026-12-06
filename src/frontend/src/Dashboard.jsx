import { Badge, CHORE, PageHeader, fmtDate, money, SPLIT, useLoad } from './shared'

export function Dashboard({ me, go }) {
  const hid = me.household_id
  const [d] = useLoad(`/households/${hid}/dashboard?memberId=${me.member_id}`)
  const [h] = useLoad(`/households/${hid}`), [mem] = useLoad(`/households/${hid}/members`)
  const [exp] = useLoad(`/households/${hid}/expenses`), [ch] = useLoad(`/households/${hid}/chores`)
  if (!d) return <p>Loading…</p>
  const open = (ch || []).filter(c => c.status !== 'Verified').slice(0, 3)
  return (<>
    <PageHeader title="Dashboard" sub={`${h?.name || ''} · ${mem?.length || 0} members`} action={<button className="btn" onClick={() => go('Expenses', 'add')}>+ Add Expense</button>} />
    <div className="stats">
      <div className="card stat"><small>You owe</small><b>{money(d.i_owe)}</b><small>To housemates</small></div>
      <div className="card stat"><small>Owed to you</small><b>{money(d.owed_to_me)}</b><small>From housemates</small></div>
      <div className="card stat"><small>Chores to verify</small><b>{d.to_verify}</b><small>Awaiting your approval</small></div>
      <div className="card stat"><small>Low-stock items</small><b>{d.low_stock}</b><small>At or below reorder level</small></div></div>
    {d.low_stock > 0 && <div className="banner">⚠ {d.low_stock} item(s) are at or below their minimum reorder level.</div>}
    <div className="cols">
      <div className="card"><div className="chead"><h3>Recent expenses</h3><button className="link" onClick={() => go('Expenses')}>View all</button></div>
        {(exp || []).slice(0, 3).map(x => <div className="lrow" key={x.expense_id}><div>{x.description || x.category}<br /><small>Paid by {x.paid_by_name} · {fmtDate(x.expense_date)}</small></div>
          <div className="right"><span>{money(x.total_amount)}</span><Badge kind={SPLIT[x.split_status]}>{x.split_status}</Badge></div></div>)}
        {exp && exp.length === 0 && <div className="empty">No expenses yet.</div>}</div>
      <div className="card"><div className="chead"><h3>Chores this week</h3><button className="link" onClick={() => go('Chores')}>View all</button></div>
        {open.map(c => <div className="lrow" key={c.chore_id}><div>{c.title}<br /><small>{c.assignee_name} · {fmtDate(c.due_date)}</small></div><Badge kind={CHORE[c.status][0]}>{CHORE[c.status][1]}</Badge></div>)}
        {ch && open.length === 0 && <div className="empty">Nothing pending. 🎉</div>}</div></div></>)
}
