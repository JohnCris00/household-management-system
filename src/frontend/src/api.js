const BASE = import.meta.env.VITE_API_URL || 'http://localhost:8080/api'
export async function api(path, method = 'GET', body) {
  const r = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.message || 'Request failed')
  return d
}
export const money = (n) =>
  '₱' +
  Number(n || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
export const today = () => new Date().toLocaleDateString('en-CA') // YYYY-MM-DD in local time
export const fmtDate = (d) =>
  new Date(String(d).slice(0, 10) + 'T00:00:00').toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  })
export const fmtTime = (t) =>
  new Date(t).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
export const initials = (n) =>
  (n || '?')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
export const form = (e) => {
  e.preventDefault()
  return Object.fromEntries(new FormData(e.target))
}
