import { useState, useEffect, useCallback } from 'react'
import { api, money, today, fmtDate, fmtTime, initials } from './api'

export function useLoad(path) {
  const [d, setD] = useState(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let ignore = false
    api(path)
      .then((r) => {
        if (!ignore) setD(r)
      })
      .catch((e) => {
        if (!ignore) alert(e.message)
      })
    return () => {
      ignore = true
    }
  }, [path, tick])
  const reload = useCallback(() => setTick((t) => t + 1), [])
  return [d, reload]
}
export const run = async (fn, after) => {
  try {
    await fn()
    after && after()
  } catch (e) {
    alert(e.message)
  }
}
export const Badge = ({ kind, children }) => (
  <span className={'badge ' + kind}>{children}</span>
)
export const CATS = [
  'Food & Groceries',
  'Utilities',
  'Household Supplies',
  'Rent',
  'Other',
]
export const SPLIT = {
  Settled: 'success',
  Unsettled: 'warning',
  Partial: 'info',
  Unsplit: 'info',
}
export const CHORE = {
  Pending: ['warning', 'Pending'],
  Done: ['info', 'Awaiting verification'],
  Verified: ['success', 'Verified'],
}
export const field = (label, el) => (
  <label className="field">
    {label}
    {el}
  </label>
)

export function PageHeader({ title, sub, action }) {
  return (
    <div className="ph">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {action}
    </div>
  )
}
export function Modal({ title, sub, onClose, children }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div>
          <h2>{title}</h2>
          <span className="sub">{sub}</span>
        </div>
        {children}
      </div>
    </div>
  )
}

export { api, money, today, fmtDate, fmtTime, initials } from './api'
