import { useState } from 'react'
import { Auth } from './Auth'
import { Dashboard } from './Dashboard'
import { Expenses } from './Expenses'
import { Chores } from './Chores'
import { Inventory } from './Inventory'
import { Members } from './Members'
import { initials } from './shared'

/* ---------------- Shell ---------------- */
const TABS = { Dashboard, Expenses, Chores, Inventory, Members }
export default function App() {
  const [me, setMe] = useState(() =>
    JSON.parse(localStorage.getItem('hms') || 'null'),
  )
  const [nav, setNav] = useState({ tab: 'Dashboard', start: null })
  const login = (m) => {
    localStorage.setItem('hms', JSON.stringify(m))
    setMe(m)
  }
  const logout = () => {
    localStorage.removeItem('hms')
    setMe(null)
    setNav({ tab: 'Dashboard', start: null })
  }
  const go = (tab, start = null) => setNav({ tab, start })
  if (!me) return <Auth onAuth={login} />
  const Tab = TABS[nav.tab]
  return (
    <div className="shell">
      <aside className="side" aria-label="Main navigation">
        <div className="brand">
          <b>HMS</b>
          <span>Household Management System</span>
        </div>
        {Object.keys(TABS).map((t) => (
          <button
            key={t}
            title={t}
            aria-label={t}
            aria-current={t === nav.tab ? 'page' : undefined}
            className={'nav' + (t === nav.tab ? ' on' : '')}
            onClick={() => go(t)}
          >
            <i />
            <span>{t}</span>
          </button>
        ))}
      </aside>
      <div className="main">
        <div className="top">
          <span className="crumb">{nav.tab}</span>
          <div className="user">
            <div className="av">{initials(me.full_name)}</div>
            <span className="user-name">{me.full_name}</span>
            <button className="btn sm dng" onClick={logout}>
              Log out
            </button>
          </div>
        </div>
        <div className="content">
          <Tab key={nav.tab + nav.start} me={me} go={go} start={nav.start} />
        </div>
      </div>
    </div>
  )
}
