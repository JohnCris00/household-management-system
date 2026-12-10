import { useState } from 'react'
import { api, field } from './shared'

export function Auth({ onAuth }) {
  const [reg, setReg] = useState(false),
    [err, setErr] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    const f = Object.fromEntries(new FormData(e.target))
    try {
      onAuth(await api(reg ? '/auth/register' : '/auth/login', 'POST', f))
    } catch (x) {
      setErr(x.message)
    }
  }
  return (
    <div className="auth">
      <div className="brandp">
        <div>
          <b style={{ fontSize: 28 }}>HMS</b>
          <div style={{ fontSize: 12, color: 'var(--muted-on-dark)' }}>
            Household Management System
          </div>
        </div>
        <div>
          <h2>Expenses, chores, and supplies — in one place.</h2>
          <div className="feat">
            <b>Split expenses</b>
            <span>Record bills and see who owes whom.</span>
          </div>
          <div className="feat">
            <b>Verify chores</b>
            <span>Assign, complete, and have a housemate approve.</span>
          </div>
          <div className="feat">
            <b>Track inventory</b>
            <span>Live stock levels and low-stock alerts.</span>
          </div>
        </div>
        <small style={{ color: 'var(--muted-on-dark)' }}>
          College of Computer Studies · Cebu Institute of Technology –
          University
        </small>
      </div>
      <div className="formp">
        <div className="card lcard">
          <h2>{reg ? 'Create a household' : 'Welcome back'}</h2>
          <span className="sub">
            {reg
              ? 'Register as the household owner.'
              : 'Log in to manage your household.'}
          </span>
          <form onSubmit={submit}>
            {err && <div className="err">{err}</div>}
            {reg && (
              <>
                {field('Your name', <input name="fullName" required />)}
                {field(
                  'Household name',
                  <input name="householdName" required />,
                )}
              </>
            )}
            {field(
              'Email',
              <input
                name="email"
                type="email"
                required
                placeholder="francis@hms.test"
              />,
            )}
            {field(
              'Password',
              <input name="password" type="password" required minLength={6} />,
            )}
            <button className="btn">
              {reg ? 'Create household' : 'Log in'}
            </button>
          </form>
          <p style={{ textAlign: 'center', marginTop: 18 }} className="sub">
            {reg ? 'Have an account? ' : 'New here? '}
            <button
              className="link"
              onClick={() => {
                setReg(!reg)
                setErr('')
              }}
            >
              {reg ? 'Log in' : 'Create a household'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
