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
export default function App() { return <main className="shell">Household Management System</main> }
