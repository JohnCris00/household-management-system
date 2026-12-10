import { useState } from 'react'
import {
  api,
  Badge,
  field,
  fmtDate,
  Modal,
  money,
  PageHeader,
  run,
  useLoad,
} from './shared'

export function Inventory({ me }) {
  const hid = me.household_id,
    [adding, setAdding] = useState(false),
    [modal, setModal] = useState(null)
  const [items, reload] = useLoad(`/households/${hid}/items`),
    [exp] = useLoad(`/households/${hid}/expenses`),
    [hist, reloadHist] = useLoad(`/households/${hid}/restocks`)
  const refresh = () => {
    reload()
    reloadHist()
    setModal(null)
  }
  const low = (items || []).filter((i) => i.low_stock)
  const add = (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    run(
      () => api(`/households/${hid}/items`, 'POST', f),
      () => {
        setAdding(false)
        refresh()
      },
    )
  }
  const submit = (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target))
    const i = modal.item
    run(
      () =>
        modal.kind === 'qty'
          ? api(`/items/${i.item_id}`, 'PUT', {
              ...i,
              quantity: f.quantity,
              reorderLevel: f.reorderLevel,
            })
          : api(`/items/${i.item_id}/restock`, 'POST', f),
      refresh,
    )
  }
  return (
    <>
      <PageHeader
        title="Household Inventory"
        sub="Current stock levels"
        action={
          <button className="btn" onClick={() => setAdding(!adding)}>
            + Add Item
          </button>
        }
      />
      {low.length > 0 && (
        <div className="banner">
          ⚠ {low.length} item(s) are at or below their minimum reorder level:{' '}
          {low.map((i) => i.name).join(', ')}.
        </div>
      )}
      {adding && (
        <form className="card pad" onSubmit={add}>
          <div className="frow">
            {field('Item name', <input name="name" required />)}
            {field('Location', <input name="location" />)}
          </div>
          <div className="frow">
            {field(
              'Quantity',
              <input name="quantity" type="number" min="0" defaultValue="0" />,
            )}
            {field('Unit', <input name="unit" defaultValue="pcs" />)}
          </div>
          <div className="frow">
            {field(
              'Reorder level',
              <input
                name="reorderLevel"
                type="number"
                min="0"
                defaultValue="1"
              />,
            )}
            <span />
          </div>
          <button className="btn">Add item</button>
        </form>
      )}
      <div className="card tbl">
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Location</th>
              <th>Quantity</th>
              <th>Reorder level</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {(items || []).map((i) => (
              <tr key={i.item_id}>
                <td>{i.name}</td>
                <td>{i.location}</td>
                <td>
                  {i.quantity} {i.unit}
                </td>
                <td>
                  {i.reorder_level} {i.unit}
                </td>
                <td>
                  <Badge kind={i.low_stock ? 'warning' : 'success'}>
                    {i.low_stock ? 'Low stock' : 'In stock'}
                  </Badge>
                </td>
                <td>
                  <div className="acts">
                    <button
                      className="btn sm out"
                      onClick={() => setModal({ kind: 'qty', item: i })}
                    >
                      Update qty
                    </button>
                    {i.low_stock && (
                      <button
                        className="btn sm"
                        onClick={() => setModal({ kind: 'restock', item: i })}
                      >
                        Log restock
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <div className="chead">
          <h3>Restock history</h3>
          <button
            className="link"
            onClick={() =>
              items?.[0] && setModal({ kind: 'restock', item: items[0] })
            }
          >
            + Log restock
          </button>
        </div>
        {(hist || []).map((r) => (
          <div className="lrow" key={r.restock_id}>
            <div>
              {r.item_name}
              <br />
              <small>
                {fmtDate(r.restock_date)}
                {r.expense_id ? ` · linked to expense #${r.expense_id}` : ''}
              </small>
            </div>
            <Badge kind="success">+{r.qty_added}</Badge>
          </div>
        ))}
        {hist && hist.length === 0 && (
          <div className="empty">No restocks logged yet.</div>
        )}
      </div>
      {modal && (
        <Modal
          title={modal.kind === 'qty' ? 'Update quantity' : 'Log restock'}
          sub={`${modal.item.name} · current ${modal.item.quantity} ${modal.item.unit}`}
          onClose={() => setModal(null)}
        >
          <form
            onSubmit={submit}
            style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            {modal.kind === 'qty' ? (
              <>
                <div className="frow">
                  {field(
                    'Quantity',
                    <input
                      name="quantity"
                      type="number"
                      min="0"
                      defaultValue={modal.item.quantity}
                      required
                    />,
                  )}
                  {field(
                    'Reorder level',
                    <input
                      name="reorderLevel"
                      type="number"
                      min="0"
                      defaultValue={modal.item.reorder_level}
                      required
                    />,
                  )}
                </div>
              </>
            ) : (
              <>
                {field(
                  'Quantity added',
                  <input name="qtyAdded" type="number" min="1" required />,
                )}
                {field(
                  'Linked expense (optional)',
                  <select name="expenseId">
                    <option value="">None</option>
                    {(exp || []).map((x) => (
                      <option key={x.expense_id} value={x.expense_id}>
                        {x.description || x.category} — {money(x.total_amount)}
                      </option>
                    ))}
                  </select>,
                )}
              </>
            )}
            <div className="acts" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn out"
                onClick={() => setModal(null)}
              >
                Cancel
              </button>
              <button className="btn">Save</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
