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
export default function App() { return <main className="shell">Household Management System</main> }
