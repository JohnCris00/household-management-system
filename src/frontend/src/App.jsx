import { useState } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
  Link,
  useNavigate,
  useLocation,
} from 'react-router-dom'
import { Auth } from './Auth'
import { Dashboard } from './Dashboard'
import { Expenses } from './Expenses'
import { Chores } from './Chores'
import { Inventory } from './Inventory'
import { Members } from './Members'
import { initials } from './shared'

/* ---------------- Routes ---------------- */
const TABS = { Dashboard, Expenses, Chores, Inventory, Members }
const pathOf = (name) => '/' + name.toLowerCase()

function NotFound() {
  return (
    <div className="card pad">
      <h2>Page not found</h2>
      <p className="sub">That address doesn't match any page in HMS.</p>
      <Link className="btn" to="/dashboard">
        Back to Dashboard
      </Link>
    </div>
  )
}

/* ---------------- Shell (only shown when logged in) ---------------- */
function Shell({ me, onLogout }) {
  const navigate = useNavigate()
  const { pathname, state, key } = useLocation()
  // Same go(tab, start) signature the pages already use, now backed by the router.
  const go = (tab, start = null) => navigate(pathOf(tab), { state: { start } })
  const start = state?.start ?? null
  const current =
    Object.keys(TABS).find((t) => pathOf(t) === pathname) || 'Not found'
  const logout = () => {
    onLogout()
    navigate('/')
  }

  return (
    <div className="shell">
      <aside className="side" aria-label="Main navigation">
        <div className="brand">
          <b>HMS</b>
          <span>Household Management System</span>
        </div>
        {Object.keys(TABS).map((t) => (
          <NavLink
            key={t}
            to={pathOf(t)}
            title={t}
            aria-label={t}
            className={({ isActive }) => 'nav' + (isActive ? ' on' : '')}
          >
            <i />
            <span>{t}</span>
          </NavLink>
        ))}
      </aside>
      <div className="main">
        <div className="top">
          <span className="crumb">{current}</span>
          <div className="user">
            <div className="av">{initials(me.full_name)}</div>
            <span className="user-name">{me.full_name}</span>
            <button className="btn sm dng" onClick={logout}>
              Log out
            </button>
          </div>
        </div>
        <div className="content">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            {Object.entries(TABS).map(([name, Tab]) => (
              // key={key} remounts the page on every navigation, like the old key={tab + start}
              <Route
                key={name}
                path={pathOf(name)}
                element={<Tab key={key} me={me} go={go} start={start} />}
              />
            ))}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </div>
    </div>
  )
}

/* ---------------- App ---------------- */
export default function App() {
  const [me, setMe] = useState(() =>
    JSON.parse(localStorage.getItem('hms') || 'null'),
  )
  const login = (m) => {
    localStorage.setItem('hms', JSON.stringify(m))
    setMe(m)
  }
  const logout = () => {
    localStorage.removeItem('hms')
    setMe(null)
  }
  if (!me) return <Auth onAuth={login} />
  return (
    <BrowserRouter>
      <Shell me={me} onLogout={logout} />
    </BrowserRouter>
  )
}