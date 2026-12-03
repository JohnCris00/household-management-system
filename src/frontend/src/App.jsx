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

function Expenses({ me, start }) {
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

/* ---------------- Chores ---------------- */
function Chores({ me }) {
  const hid = me.household_id, [tab, setTab] = useState(''), [adding, setAdding] = useState(false)
  const [ch, reload] = useLoad(`/households/${hid}/chores?status=${tab}`), [mem] = useLoad(`/households/${hid}/members`)
  const add = e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); run(() => api('/chores', 'POST', f), () => { setAdding(false); reload() }) }
  const act = (c, path, body) => run(() => api(`/chores/${c.chore_id}/${path}`, 'PUT', body), reload)
  return (<>
    <PageHeader title="Chores" sub="Assign tasks, track progress and verify completion" action={<button className="btn" onClick={() => setAdding(!adding)}>+ Assign Chore</button>} />
    {adding && <form className="card pad" onSubmit={add}><div className="frow">{field('Title', <input name="title" required />)}
      {field('Assigned to', <select name="assignedTo">{(mem || []).map(m => <option key={m.member_id} value={m.member_id}>{m.full_name}</option>)}</select>)}</div>
      <div className="frow">{field('Due date', <input name="dueDate" type="date" defaultValue={today()} required />)}<span /></div><button className="btn">Assign</button></form>}
    <div className="tabs">{[['', 'All'], ['Pending', 'Pending'], ['Done', 'Awaiting verification'], ['Verified', 'Verified']].map(([k, l]) =>
      <button key={k} className={'tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
    <div className="card tbl"><table><thead><tr><th>Chore</th><th>Assigned to</th><th>Due date</th><th>Status</th><th>Verified by</th><th>Actions</th></tr></thead><tbody>
      {(ch || []).map(c => { const over = c.due_date < today() && c.status !== 'Verified'
        return <tr key={c.chore_id} className={over ? 'over' : ''}><td>{c.title}</td><td>{c.assignee_name}</td><td>{fmtDate(c.due_date)} {over && <Badge kind="danger">Overdue</Badge>}</td>
          <td><Badge kind={CHORE[c.status][0]}>{CHORE[c.status][1]}</Badge></td><td>{c.verifier_name || '—'}</td>
          <td><div className="acts">{c.status === 'Pending' && c.assigned_to === me.member_id && <button className="btn sm out" onClick={() => act(c, 'done', { memberId: me.member_id })}>Mark done</button>}
            {c.status === 'Done' && c.assigned_to !== me.member_id && <><button className="btn sm" onClick={() => act(c, 'verify', { memberId: me.member_id, approve: true })}>✓ Approve</button>
              <button className="btn sm dng" onClick={() => act(c, 'verify', { memberId: me.member_id, approve: false })}>✕ Reject</button></>}</div></td></tr> })}
      {ch && ch.length === 0 && <tr><td colSpan={6} className="empty">No chores here.</td></tr>}</tbody></table></div>
    <span className="sub">Completed chores must be verified by a different housemate. Your own completed chores can't be verified by you.</span></>)
}

/* ---------------- Inventory ---------------- */
function Inventory({ me }) {
  const hid = me.household_id, [adding, setAdding] = useState(false), [modal, setModal] = useState(null)
  const [items, reload] = useLoad(`/households/${hid}/items`), [exp] = useLoad(`/households/${hid}/expenses`), [hist, reloadHist] = useLoad(`/households/${hid}/restocks`)
  const refresh = () => { reload(); reloadHist(); setModal(null) }
  const low = (items || []).filter(i => i.low_stock)
  const add = e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); run(() => api(`/households/${hid}/items`, 'POST', f), () => { setAdding(false); refresh() }) }
  const submit = e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const i = modal.item
    run(() => modal.kind === 'qty' ? api(`/items/${i.item_id}`, 'PUT', { ...i, quantity: f.quantity, reorderLevel: f.reorderLevel }) : api(`/items/${i.item_id}/restock`, 'POST', f), refresh) }
  return (<>
    <PageHeader title="Household Inventory" sub="Current stock levels" action={<button className="btn" onClick={() => setAdding(!adding)}>+ Add Item</button>} />
    {low.length > 0 && <div className="banner">⚠ {low.length} item(s) are at or below their minimum reorder level: {low.map(i => i.name).join(', ')}.</div>}
    {adding && <form className="card pad" onSubmit={add}><div className="frow">{field('Item name', <input name="name" required />)}{field('Location', <input name="location" />)}</div>
      <div className="frow">{field('Quantity', <input name="quantity" type="number" min="0" defaultValue="0" />)}{field('Unit', <input name="unit" defaultValue="pcs" />)}</div>
      <div className="frow">{field('Reorder level', <input name="reorderLevel" type="number" min="0" defaultValue="1" />)}<span /></div><button className="btn">Add item</button></form>}
    <div className="card tbl"><table><thead><tr><th>Item</th><th>Location</th><th>Quantity</th><th>Reorder level</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      {(items || []).map(i => <tr key={i.item_id}><td>{i.name}</td><td>{i.location}</td><td>{i.quantity} {i.unit}</td><td>{i.reorder_level} {i.unit}</td>
        <td><Badge kind={i.low_stock ? 'warning' : 'success'}>{i.low_stock ? 'Low stock' : 'In stock'}</Badge></td>
        <td><div className="acts"><button className="btn sm out" onClick={() => setModal({ kind: 'qty', item: i })}>Update qty</button>
          {i.low_stock && <button className="btn sm" onClick={() => setModal({ kind: 'restock', item: i })}>Log restock</button>}</div></td></tr>)}</tbody></table></div>
    <div className="card"><div className="chead"><h3>Restock history</h3><button className="link" onClick={() => items?.[0] && setModal({ kind: 'restock', item: items[0] })}>+ Log restock</button></div>
      {(hist || []).map(r => <div className="lrow" key={r.restock_id}><div>{r.item_name}<br /><small>{fmtDate(r.restock_date)}{r.expense_id ? ` · linked to expense #${r.expense_id}` : ''}</small></div><Badge kind="success">+{r.qty_added}</Badge></div>)}
      {hist && hist.length === 0 && <div className="empty">No restocks logged yet.</div>}</div>
    {modal && <Modal title={modal.kind === 'qty' ? 'Update quantity' : 'Log restock'} sub={`${modal.item.name} · current ${modal.item.quantity} ${modal.item.unit}`} onClose={() => setModal(null)}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {modal.kind === 'qty' ? <><div className="frow">{field('Quantity', <input name="quantity" type="number" min="0" defaultValue={modal.item.quantity} required />)}
          {field('Reorder level', <input name="reorderLevel" type="number" min="0" defaultValue={modal.item.reorder_level} required />)}</div></> :
          <>{field('Quantity added', <input name="qtyAdded" type="number" min="1" required />)}
            {field('Linked expense (optional)', <select name="expenseId"><option value="">None</option>{(exp || []).map(x => <option key={x.expense_id} value={x.expense_id}>{x.description || x.category} — {money(x.total_amount)}</option>)}</select>)}</>}
        <div className="acts" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn out" onClick={() => setModal(null)}>Cancel</button><button className="btn">Save</button></div></form></Modal>}</>)
}

/* ---------------- Household & Members ---------------- */
function Members({ me }) {
  const hid = me.household_id, owner = me.role === 'owner', [inv, setInv] = useState(false)
  const [h] = useLoad(`/households/${hid}`), [mem, reload] = useLoad(`/households/${hid}/members`)
  const add = e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); run(() => api(`/households/${hid}/members`, 'POST', { ...f, requesterId: me.member_id }), () => { setInv(false); reload() }) }
  return (<>
    <PageHeader title="Household" sub="Manage household details and members" action={owner && <button className="btn" onClick={() => setInv(!inv)}>+ Invite Member</button>} />
    <div className="card pad"><h3 style={{ marginBottom: 14 }}>Household details</h3><div className="frow" style={{ margin: 0 }}>
      {field('Household name', <input readOnly value={h?.name || ''} />)}{field('Address', <input readOnly value={h?.address || ''} />)}</div></div>
    {inv && <form className="card pad" onSubmit={add}><div className="frow">{field('Full name', <input name="fullName" required />)}{field('Email', <input name="email" type="email" required />)}</div>
      <div className="frow">{field('Temporary password', <input name="password" minLength={6} required />)}<span /></div><button className="btn">Add member</button></form>}
    <h3>Members</h3>
    <div className="card tbl"><table><thead><tr><th>Member</th><th>Email</th><th>Role</th><th>Actions</th></tr></thead><tbody>
      {(mem || []).map(m => <tr key={m.member_id}><td><div className="splitrow"><div className="av">{initials(m.full_name)}</div>{m.full_name}</div></td><td>{m.email}</td>
        <td><Badge kind={m.role === 'owner' ? 'warning' : 'info'}>{m.role === 'owner' ? 'Owner' : 'Member'}</Badge></td>
        <td>{owner && m.member_id !== me.member_id && <button className="btn sm dng" onClick={() => confirm('Remove member?') && run(() => api(`/households/${hid}/members/${m.member_id}?requesterId=${me.member_id}`, 'DELETE'), reload)}>Remove</button>}</td></tr>)}</tbody></table></div></>)
}

/* ---------------- Shell ---------------- */
const TABS = { Dashboard, Expenses, Chores, Inventory, Members }
export default function App() {
  const [me, setMe] = useState(() => JSON.parse(localStorage.getItem('hms') || 'null'))
  const [nav, setNav] = useState({ tab: 'Dashboard', start: null })
  const login = m => { localStorage.setItem('hms', JSON.stringify(m)); setMe(m) }
  const logout = () => { localStorage.removeItem('hms'); setMe(null); setNav({ tab: 'Dashboard', start: null }) }
  const go = (tab, start = null) => setNav({ tab, start })
  if (!me) return <Auth onAuth={login} />
  const Tab = TABS[nav.tab]
  return (<div className="shell"><aside className="side" aria-label="Main navigation"><div className="brand"><b>HMS</b><span>Household Management System</span></div>
    {Object.keys(TABS).map(t => <button key={t} title={t} aria-label={t} aria-current={t === nav.tab ? 'page' : undefined} className={'nav' + (t === nav.tab ? ' on' : '')} onClick={() => go(t)}><i /><span>{t}</span></button>)}</aside>
    <div className="main"><div className="top"><span className="crumb">{nav.tab}</span>
      <div className="user"><div className="av">{initials(me.full_name)}</div><span className="user-name">{me.full_name}</span><button className="btn sm dng" onClick={logout}>Log out</button></div></div>
      <div className="content"><Tab key={nav.tab + nav.start} me={me} go={go} start={nav.start} /></div></div></div>)
}
