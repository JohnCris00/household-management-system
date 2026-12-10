import { useState } from 'react'
import { api, Badge, field, initials, PageHeader, run, useLoad } from './shared'

export function Members({ me }) {
  const hid = me.household_id,
    owner = me.role === 'owner',
    [inv, setInv] = useState(false)
  const [h] = useLoad(`/households/${hid}`),
    [mem, reload] = useLoad(`/households/${hid}/members`)
  const add = (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    run(
      () =>
        api(`/households/${hid}/members`, 'POST', {
          ...f,
          requesterId: me.member_id,
        }),
      () => {
        setInv(false)
        reload()
      },
    )
  }
  return (
    <>
      <PageHeader
        title="Household"
        sub="Manage household details and members"
        action={
          owner && (
            <button className="btn" onClick={() => setInv(!inv)}>
              + Invite Member
            </button>
          )
        }
      />
      <div className="card pad">
        <h3 style={{ marginBottom: 14 }}>Household details</h3>
        <div className="frow" style={{ margin: 0 }}>
          {field('Household name', <input readOnly value={h?.name || ''} />)}
          {field('Address', <input readOnly value={h?.address || ''} />)}
        </div>
      </div>
      {inv && (
        <form className="card pad" onSubmit={add}>
          <div className="frow">
            {field('Full name', <input name="fullName" required />)}
            {field('Email', <input name="email" type="email" required />)}
          </div>
          <div className="frow">
            {field(
              'Temporary password',
              <input name="password" minLength={6} required />,
            )}
            <span />
          </div>
          <button className="btn">Add member</button>
        </form>
      )}
      <h3>Members</h3>
      <div className="card tbl">
        <table>
          <thead>
            <tr>
              <th>Member</th>
              <th>Email</th>
              <th>Role</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {(mem || []).map((m) => (
              <tr key={m.member_id}>
                <td>
                  <div className="splitrow">
                    <div className="av">{initials(m.full_name)}</div>
                    {m.full_name}
                  </div>
                </td>
                <td>{m.email}</td>
                <td>
                  <Badge kind={m.role === 'owner' ? 'warning' : 'info'}>
                    {m.role === 'owner' ? 'Owner' : 'Member'}
                  </Badge>
                </td>
                <td>
                  {owner && m.member_id !== me.member_id && (
                    <button
                      className="btn sm dng"
                      onClick={() =>
                        confirm('Remove member?') &&
                        run(
                          () =>
                            api(
                              `/households/${hid}/members/${m.member_id}?requesterId=${me.member_id}`,
                              'DELETE',
                            ),
                          reload,
                        )
                      }
                    >
                      Remove
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
