import { useState, useEffect, useCallback } from 'react'
import { api, money, today, fmtDate, fmtTime, initials } from './api'

function useLoad(path) {
  const [d, setD] = useState(null)
  const load = useCallback(() => api(path).then(setD).catch(e => alert(e.message)), [path])
  useEffect(() => { load() }, [load])
  return [d, load]
}
const run = async (fn, after) => { try { await fn(); after && after() } catch (e) { alert(e.message) } }
const Badge = ({ kind, children }) => <span className={'badge ' + kind}>{children}</span>
const CATS = ['Food & Groceries', 'Utilities', 'Household Supplies', 'Rent', 'Other']
const SPLIT = { Settled: 'success', Unsettled: 'warning', Partial: 'info', Unsplit: 'info' }
const CHORE = { Pending: ['warning', 'Pending'], Done: ['info', 'Awaiting verification'], Verified: ['success', 'Verified'] }
const field = (label, el) => <label className="field">{label}{el}</label>

function PageHeader({ title, sub, action }) {
  return <div className="ph"><div><h1>{title}</h1><p>{sub}</p></div>{action}</div>
}
function Modal({ title, sub, onClose, children }) {
  return <div className="overlay" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}>
    <div><h2>{title}</h2><span className="sub">{sub}</span></div>{children}</div></div>
}

/* ---------------- Login / Register ---------------- */
function Auth({ onAuth }) {
  const [reg, setReg] = useState(false), [err, setErr] = useState('')
  const submit = async e => {
    e.preventDefault(); setErr('')
    const f = Object.fromEntries(new FormData(e.target))
    try { onAuth(await api(reg ? '/auth/register' : '/auth/login', 'POST', f)) } catch (x) { setErr(x.message) }
  }
  return (<div className="auth">
    <div className="brandp"><div><b style={{ fontSize: 28 }}>HMS</b><div style={{ fontSize: 12, color: 'var(--muted-on-dark)' }}>Household Management System</div></div>
      <div><h2>Expenses, chores, and supplies — in one place.</h2>
        <div className="feat"><b>Split expenses</b><span>Record bills and see who owes whom.</span></div>
        <div className="feat"><b>Verify chores</b><span>Assign, complete, and have a housemate approve.</span></div>
        <div className="feat"><b>Track inventory</b><span>Live stock levels and low-stock alerts.</span></div></div>
      <small style={{ color: 'var(--muted-on-dark)' }}>College of Computer Studies · Cebu Institute of Technology – University</small></div>
    <div className="formp"><div className="card lcard"><h2>{reg ? 'Create a household' : 'Welcome back'}</h2>
      <span className="sub">{reg ? 'Register as the household owner.' : 'Log in to manage your household.'}</span>
      <form onSubmit={submit}>{err && <div className="err">{err}</div>}
        {reg && <>{field('Your name', <input name="fullName" required />)}{field('Household name', <input name="householdName" required />)}</>}
        {field('Email', <input name="email" type="email" required placeholder="francis@hms.test" />)}
        {field('Password', <input name="password" type="password" required minLength={6} />)}
        <button className="btn">{reg ? 'Create household' : 'Log in'}</button></form>
      <p style={{ textAlign: 'center', marginTop: 18 }} className="sub">{reg ? 'Have an account? ' : 'New here? '}
        <button className="link" onClick={() => { setReg(!reg); setErr('') }}>{reg ? 'Log in' : 'Create a household'}</button></p></div></div></div>)
}

/* ---------------- Dashboard ---------------- */
function Dashboard({ me, go }) {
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

/* ---------------- Expenses: list / add+split / detail with comments ---------------- */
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

export default function App() { return <main className="shell">Household Management System</main> }
