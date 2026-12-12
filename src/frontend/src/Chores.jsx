import { useState } from 'react'
import {
  api,
  Badge,
  CHORE,
  field,
  fmtDate,
  PageHeader,
  run,
  today,
  useLoad,
} from './shared'

export function Chores({ me }) {
  const hid = me.household_id,
    [tab, setTab] = useState(''),
    [adding, setAdding] = useState(false)
  const [ch, reload] = useLoad(`/households/${hid}/chores?status=${tab}`),
    [mem] = useLoad(`/households/${hid}/members`)
   const add = (e) => {
    e.preventDefault()
    const f = {
      ...Object.fromEntries(new FormData(e.target)),
      householdId: hid,
    }
    run(
      () => api('/chores', 'POST', f),
      () => {
        setAdding(false)
        reload()
      },
    )
  }
  const act = (c, path, body) =>
    run(() => api(`/chores/${c.chore_id}/${path}`, 'PUT', body), reload)
  return (
    <>
      <PageHeader
        title="Chores"
        sub="Assign tasks, track progress and verify completion"
        action={
          <button className="btn" onClick={() => setAdding(!adding)}>
            + Assign Chore
          </button>
        }
      />
      {adding && (
        <form className="card pad" onSubmit={add}>
          <div className="frow">
            {field('Title', <input name="title" required />)}
            {field(
              'Assigned to',
              <select name="assignedTo">
                {(mem || []).map((m) => (
                  <option key={m.member_id} value={m.member_id}>
                    {m.full_name}
                  </option>
                ))}
              </select>,
            )}
          </div>
          <div className="frow">
            {field(
              'Due date',
              <input
                name="dueDate"
                type="date"
                defaultValue={today()}
                required
              />,
            )}
            <span />
          </div>
          <button className="btn">Assign</button>
        </form>
      )}
      <div className="tabs">
        {[
          ['', 'All'],
          ['Pending', 'Pending'],
          ['Done', 'Awaiting verification'],
          ['Verified', 'Verified'],
        ].map(([k, l]) => (
          <button
            key={k}
            className={'tab' + (tab === k ? ' on' : '')}
            onClick={() => setTab(k)}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="card tbl">
        <table>
          <thead>
            <tr>
              <th>Chore</th>
              <th>Assigned to</th>
              <th>Due date</th>
              <th>Status</th>
              <th>Verified by</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {(ch || []).map((c) => {
              const over = c.due_date < today() && c.status !== 'Verified'
              return (
                <tr key={c.chore_id} className={over ? 'over' : ''}>
                  <td>{c.title}</td>
                  <td>{c.assignee_name}</td>
                  <td>
                    {fmtDate(c.due_date)}{' '}
                    {over && <Badge kind="danger">Overdue</Badge>}
                  </td>
                  <td>
                    <Badge kind={CHORE[c.status][0]}>
                      {CHORE[c.status][1]}
                    </Badge>
                  </td>
                  <td>{c.verifier_name || '—'}</td>
                  <td>
                    <div className="acts">
                      {c.status === 'Pending' &&
                        c.assigned_to === me.member_id && (
                          <button
                            className="btn sm out"
                            onClick={() =>
                              act(c, 'done', { memberId: me.member_id })
                            }
                          >
                            Mark done
                          </button>
                        )}
                      {c.status === 'Done' &&
                        c.assigned_to !== me.member_id && (
                          <>
                            <button
                              className="btn sm"
                              onClick={() =>
                                act(c, 'verify', {
                                  memberId: me.member_id,
                                  approve: true,
                                })
                              }
                            >
                              ✓ Approve
                            </button>
                            <button
                              className="btn sm dng"
                              onClick={() =>
                                act(c, 'verify', {
                                  memberId: me.member_id,
                                  approve: false,
                                })
                              }
                            >
                              ✕ Reject
                            </button>
                          </>
                        )}
                    </div>
                  </td>
                </tr>
              )
            })}
            {ch && ch.length === 0 && (
              <tr>
                <td colSpan={6} className="empty">
                  No chores here.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <span className="sub">
        Completed chores must be verified by a different housemate. Your own
        completed chores can't be verified by you.
      </span>
    </>
  )
}
