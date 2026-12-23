import { useState } from 'react'
import { ChevronRight, Store } from 'lucide-react'
import { loadDemo } from './demo'
import { getAgency, getPkg } from './data'
import { fmtDate, plural, rs, view, type Request } from './logic'
import { patch, reset, set, useStore } from './store'
import { Empty, go, Header, Sheet, toast } from './ui'

export function You() {
  const { me, trips, theme } = useStore()
  const [name, setName] = useState(me!.name),
    [sure, setSure] = useState(false)
  const waiting = Object.values(trips).filter((t) => view(t).request?.status === 'sent').length
  return (
    <>
      <Header title={me!.name} sub={plural(Object.keys(trips).length, 'trip') + ' on this phone'} />
      <main className="page">
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            set((s) => ({ me: { ...s.me!, name: name.trim() } }))
            toast('Name saved')
          }}
        >
          <label>
            Your name
            <input
              className="input"
              value={name}
              maxLength={24}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <button className="btn ghost" disabled={!name.trim() || name.trim() === me!.name}>
            Save name
          </button>
          <p className="soft">New trips use this name.</p>
        </form>
        <a className="rowlink" href="#/desk">
          <Store size={26} />
          <span>
            <strong>Agency desk</strong>
            <small>
              {waiting
                ? plural(waiting, 'request') + ' waiting for an answer'
                : 'See booking requests the way an agency would'}
            </small>
          </span>
          <ChevronRight size={20} />
        </a>
        <h2>Appearance</h2>
        <div className="chips" role="group" aria-label="Appearance">
          {(
            [
              ['auto', 'Match phone'],
              ['light', 'Light'],
              ['dark', 'Dark'],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              className="chip"
              aria-pressed={theme === k}
              onClick={() => set(() => ({ theme: k }))}
            >
              {l}
            </button>
          ))}
        </div>
        <h2>Demo trips</h2>
        <p>Adds a trip that is still voting and one that is booked, with costs and a packing list.</p>
        <button
          className="btn ghost gap"
          onClick={() => {
            loadDemo()
            toast('Two demo trips added')
            go('/trips')
          }}
        >
          Load demo trips
        </button>
        <h2>About Musafir</h2>
        <p>
          Musafir (مسافر) means traveller. It’s a semester project for planning and booking group trips. The
          agencies, prices, ratings and reviews are samples, and no payment is taken.
        </p>
        <button className="link danger" onClick={() => setSure(true)}>
          Clear everything on this phone
        </button>
        {sure && (
          <Sheet title="Clear everything?" onClose={() => setSure(false)}>
            <p>Your name and every trip on this phone will be deleted.</p>
            <div className="stack">
              <button
                className="btn"
                onClick={() => {
                  reset()
                  go('/', true)
                }}
              >
                Clear everything
              </button>
              <button className="btn ghost" onClick={() => setSure(false)}>
                Keep my trips
              </button>
            </div>
          </Sheet>
        )}
      </main>
    </>
  )
}

export function Desk() {
  const { trips } = useStore()
  const list = Object.values(trips)
    .map((t) => ({ t, v: view(t) }))
    .filter((x) => x.v.request)
    .sort((a, b) => b.v.request!.at - a.v.request!.at)
  const answer = (id: string, r: Request, status: 'confirmed' | 'declined') => {
    patch(id, { req: { ...r, status, decidedAt: Date.now() } })
    toast(status === 'confirmed' ? 'Booking confirmed' : 'Booking declined')
  }
  return (
    <>
      <Header back="/you" title="Agency desk" sub="Demo of what the travel agency sees" />
      <main className="page">
        {!list.length ? (
          <Empty
            title="No booking requests"
            text="Send one from a trip’s Booking tab and it will show up here."
          >
            <a className="btn" href="#/trips">
              Your trips
            </a>
          </Empty>
        ) : (
          <ul className="desk">
            {list.map(({ t, v }) => {
              const r = v.request!,
                p = getPkg(r.pkg)!
              return (
                <li key={t.id}>
                  <p className="soft">For {getAgency(p.agency).name}</p>
                  <strong>{p.title}</strong>
                  <p>
                    {v.members.find((m) => m.id === v.meta.owner)?.name ?? 'A traveller'},{' '}
                    {plural(r.people, 'person')}, leaving {fmtDate(v.meta.start)}
                  </p>
                  {r.note && <p>Note: {r.note}</p>}
                  <p className="price">{rs(p.price * r.people)}</p>
                  {r.status === 'sent' ? (
                    <div className="opt-act">
                      <button className="btn small" onClick={() => answer(t.id, r, 'confirmed')}>
                        Confirm booking
                      </button>
                      <button className="btn small ghost" onClick={() => answer(t.id, r, 'declined')}>
                        Decline
                      </button>
                    </div>
                  ) : (
                    <a className="state" href={`#/trip/${t.id}/booking`}>
                      {r.status === 'confirmed' ? 'Confirmed' : 'Declined'}. Open the trip
                    </a>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </main>
    </>
  )
}
