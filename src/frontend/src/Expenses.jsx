import { useState } from 'react'
import { api, Badge, CATS, field, fmtDate, fmtTime, initials, Modal, money, PageHeader, run, SPLIT, today, useLoad } from './shared'

const equalSplit = (total, ids) => {
  const cents = Math.round(Number(total || 0) * 100), n = ids.length || 1, base = Math.floor(cents / n), out = {}
  ids.forEach((id, i) => { out[id] = ((base + (i === 0 ? cents - base * n : 0)) / 100).toFixed(2) }); return out
}

function AddExpense({ me, mem, onDone }) {
  const [f, setF] = useState({ description: '', category: CATS[0], total: '', date: today(), paidBy: me.member_id })
  const [sel, setSel] = useState(() => mem.map(m => m.member_id)), [manual, setManual] = useState(null)
  const amounts = manual || equalSplit(f.total, sel)
  const assigned = sel.reduce((s, id) => s + Math.round(Number(amounts[id] || 0) * 100), 0), totalC = Math.round(Number(f.total || 0) * 100)
  const match = totalC > 0 && assigned === totalC
  const toggle = id => { setSel(sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id]); setManual(null) }
  const save = () => run(() => api('/expenses', 'POST', { paidBy: f.paidBy, category: f.category, description: f.description, totalAmount: f.total, expenseDate: f.date,
    splits: sel.map(id => ({ memberId: id, amountOwed: amounts[id] })) }), onDone)
  return (<>
    <PageHeader title="Add Expense" sub="Record a new shared bill and split it" />
    <div className="card pad">
      <div className="frow">{field('Description', <input value={f.description} onChange={e => setF({ ...f, description: e.target.value })} placeholder="Weekly groceries" />)}
        {field('Category', <select value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{CATS.map(c => <option key={c}>{c}</option>)}</select>)}</div>
      <div className="frow">{field('Total amount (₱)', <input type="number" step="0.01" min="0.01" value={f.total} onChange={e => { setF({ ...f, total: e.target.value }); setManual(null) }} />)}
        {field('Expense date', <input type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} />)}</div>
      <div className="frow">{field('Paid by', <select value={f.paidBy} onChange={e => setF({ ...f, paidBy: e.target.value })}>{mem.map(m => <option key={m.member_id} value={m.member_id}>{m.full_name}</option>)}</select>)}<span /></div>
    </div>
    <div className="card tbl"><table><thead><tr><th>Split among</th><th className="num">Amount owed (₱)</th></tr></thead><tbody>
      {mem.map(m => <tr key={m.member_id}><td><label className="splitrow"><input type="checkbox" checked={sel.includes(m.member_id)} onChange={() => toggle(m.member_id)} />{m.full_name}{String(m.member_id) === String(f.paidBy) && ' (payer)'}</label></td>
        <td className="num"><input className="amt" type="number" step="0.01" disabled={!sel.includes(m.member_id)} value={sel.includes(m.member_id) ? amounts[m.member_id] ?? '' : ''}
          onChange={e => setManual({ ...amounts, [m.member_id]: e.target.value })} /></td></tr>)}</tbody></table></div>
    <div className={'banner ' + (match ? 'ok' : 'bad')}>{match ? '✓ ' : '✕ '}Assigned {money(assigned / 100)} of {money(totalC / 100)}{!match && ' — splits must add up to the total'}</div>
    <div className="acts"><button className="btn out" onClick={() => setManual(null)}>Split equally</button>
      <button className="btn" disabled={!match} onClick={save}>Save expense</button><button className="btn out" onClick={() => onDone(false)}>Cancel</button></div></>)
}

function Comments({ me, expenseId, onChange }) {
  const [list, reload] = useLoad(`/expenses/${expenseId}/comments`)
  const [body, setBody] = useState(''), [concern, setConcern] = useState(false)
  const post = () => run(() => api(`/expenses/${expenseId}/comments`, 'POST', { memberId: me.member_id, body, isConcern: concern }), () => { setBody(''); setConcern(false); reload(); onChange() })
  const del = c => confirm('Delete your comment?') && run(() => api(`/comments/${c.comment_id}?memberId=${me.member_id}`, 'DELETE'), () => { reload(); onChange() })
  return (<div className="card"><div className="chead"><h3>Comments {list ? `(${list.length})` : ''}</h3><small className="sub">Visible to everyone in the household</small></div>
    {list && list.length === 0 && <div className="empty">No comments yet. Disagree with your share or spot a mistake? Say it here instead of in person.</div>}
    {(list || []).map(c => <div key={c.comment_id} className={'comment' + (c.is_concern ? ' concern' : '')}><div className="av">{initials(c.full_name)}</div>
      <div className="cbody"><div className="cmeta"><b>{c.full_name}</b><Badge kind="info">{c.role === 'owner' ? 'Owner' : 'Member'}</Badge>
        {c.is_concern && <Badge kind="warning">⚠ Concern</Badge>}<small>{fmtTime(c.created_at)}</small></div><div className="ctext">{c.body}</div></div>
      {c.member_id === me.member_id && <button className="btn sm dng" onClick={() => del(c)}>Delete</button>}</div>)}
    <div className="composer"><textarea maxLength={500} value={body} onChange={e => setBody(e.target.value)} placeholder="Write a comment or raise a concern about this bill or your split…" />
      <div className="row"><label className="chk"><input type="checkbox" checked={concern} onChange={e => setConcern(e.target.checked)} style={{ height: 'auto' }} /> Flag as a concern</label>
        <span><small className="sub">{body.length}/500 </small><button className="btn" disabled={!body.trim()} onClick={post}>Post comment</button></span></div></div></div>)
}

function ExpenseDetail({ me, x, onBack, onChange }) {
  const [splits, reload] = useLoad(`/households/${me.household_id}/splits`)
  const mine = (splits || []).filter(s => s.expense_id === x.expense_id)
  return (<>
    <PageHeader title={x.description || x.category} sub="Expense details, splits and discussion" action={<button className="btn out" onClick={onBack}>‹ Back to expenses</button>} />
    <div className="card summary"><div><small>Category</small><b>{x.category}</b></div><div><small>Paid by</small><b>{x.paid_by_name}</b></div>
      <div><small>Total amount</small><b>{money(x.total_amount)}</b></div><div><small>Date</small><b>{fmtDate(x.expense_date)}</b></div></div>
    <div className="card tbl"><table><thead><tr><th>Member</th><th>Owes</th><th className="num">Amount</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {mine.map(s => <tr key={s.split_id}><td>{s.debtor}</td><td>{s.creditor}</td><td className="num">{money(s.amount_owed)}</td>
        <td><Badge kind={s.is_settled ? 'success' : 'warning'}>{s.is_settled ? 'Settled' : 'Unsettled'}</Badge></td>
        <td>{!s.is_settled && <button className="btn sm out" onClick={() => run(() => api(`/splits/${s.split_id}/settle`, 'PUT'), () => { reload(); onChange() })}>Mark settled</button>}</td></tr>)}
      {splits && mine.length === 0 && <tr><td colSpan={5} className="empty">Nothing to settle — the payer covers their own share.</td></tr>}</tbody></table></div>
    <Comments me={me} expenseId={x.expense_id} onChange={onChange} /></>)
}

export function Expenses({ me, start }) {
  const hid = me.household_id
  const [view, setView] = useState(start === 'add' ? 'add' : 'list')
  const [q, setQ] = useState(''), [cat, setCat] = useState(''), [month, setMonth] = useState('')
  let qs = ''
  if (cat) qs += `&category=${encodeURIComponent(cat)}`
  if (month) { const [y, m] = month.split('-'); qs += `&from=${month}-01&to=${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}` }
  const [exp, reload] = useLoad(`/households/${hid}/expenses?${qs.slice(1)}`)
  const [mem] = useLoad(`/households/${hid}/members`), [bal, reloadBal] = useLoad(`/households/${hid}/balances`)
  const refresh = () => { reload(); reloadBal() }
  if (view === 'add') return mem ? <AddExpense me={me} mem={mem} onDone={ok => { setView('list'); ok !== false && refresh() }} /> : <p>Loading…</p>
  if (typeof view === 'object') return <ExpenseDetail me={me} x={view} onBack={() => { setView('list'); refresh() }} onChange={refresh} />
  const rows = (exp || []).filter(x => (x.description + x.category).toLowerCase().includes(q.toLowerCase()))
  return (<>
    <PageHeader title="Expenses" sub="Record, categorize and split shared bills" action={<button className="btn" onClick={() => setView('add')}>+ Add Expense</button>} />
    <div className="card pad" style={{ padding: 16 }}><b>Who owes whom</b>
      {!bal || bal.length === 0 ? <div className="sub" style={{ marginTop: 6 }}>All settled up.</div> :
        <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>{bal.map((b, i) => <li key={i}><b>{b.debtor}</b> owes <b>{b.creditor}</b> {money(b.amount)}</li>)}</ul>}</div>
    <div className="filters"><input className="grow" placeholder="Search expenses…" value={q} onChange={e => setQ(e.target.value)} />
      <select value={cat} onChange={e => setCat(e.target.value)}><option value="">All categories</option>{CATS.map(c => <option key={c}>{c}</option>)}</select>
      <input type="month" value={month} onChange={e => setMonth(e.target.value)} /></div>
    <div className="card tbl"><table><thead><tr><th>Date</th><th>Expense</th><th>Category</th><th>Paid by</th><th className="num">Total</th><th>Split status</th><th>Comments</th><th>Actions</th></tr></thead><tbody>
      {rows.map(x => <tr key={x.expense_id}><td>{fmtDate(x.expense_date)}</td><td>{x.description}</td><td>{x.category}</td><td>{x.paid_by_name}</td>
        <td className="num">{money(x.total_amount)}</td><td><Badge kind={SPLIT[x.split_status]}>{x.split_status}</Badge></td>
        <td>{Number(x.comment_count) > 0 ? <>💬 {x.comment_count} {Number(x.concern_count) > 0 && <Badge kind="warning">⚠ {x.concern_count}</Badge>}</> : <span className="sub">—</span>}</td>
        <td><button className="btn sm out" onClick={() => setView(x)}>View</button></td></tr>)}
      {exp && rows.length === 0 && <tr><td colSpan={8} className="empty">No expenses found.</td></tr>}</tbody></table></div>
    <span className="sub">Showing {rows.length} expense(s)</span></>)
}
