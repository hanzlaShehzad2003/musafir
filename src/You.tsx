import { useState } from 'react'
import { Camera, ChevronRight, Store } from 'lucide-react'
import { loadDemo } from './demo'
import { getAgency, getPkg } from './data'
import { fmtDate, plural, rs, view, type Request } from './logic'
import { patch, reset, set, useStore } from './store'
import { changePassword, deleteAccount, logOut, rename } from './account'
import { AuthForm, Password, type AuthMode } from './Welcome'
import { licencePage, Photo, photos, sourcePage } from './Photo'
import { Empty, go, Header, Sheet, toast } from './ui'

export function You() {
  const { me, trips, theme, account } = useStore()
  const [name, setName] = useState(me!.name),
    [sure, setSure] = useState(false),
    [auth, setAuth] = useState<AuthMode | null>(null),
    [sheet, setSheet] = useState<'password' | 'delete' | null>(null)
  const waiting = Object.values(trips).filter((t) => view(t).request?.status === 'sent').length
  return (
    <>
      <Header
        title={me!.name}
        sub={plural(Object.keys(trips).length, 'trip') + (account ? ' in your account' : ' on this phone')}
      />
      <main className="page">
        {!account || account.expired ? (
          <section className="callout">
            <p>
              {account
                ? 'You’ve been logged out. Log in again to keep saving your trips.'
                : 'You’re using Musafir as a guest. Create an account to keep your trips on every phone you use.'}
            </p>
            {!account && (
              <button className="btn small" onClick={() => setAuth('signup')}>
                Create account
              </button>
            )}
            <button className="link" onClick={() => setAuth('login')}>
              Log in
            </button>
          </section>
        ) : (
          <p className="soft">Logged in as {account.email}</p>
        )}
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault()
            if (name.trim()) toast((await rename(name.trim())) || 'Name saved')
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
        <a className="rowlink" href="#/photos">
          <Camera size={26} />
          <span>
            <strong>Photo credits</strong>
            <small>The people who took the pictures in this app</small>
          </span>
          <ChevronRight size={20} />
        </a>
        {account && (
          <>
            <h2>Account</h2>
            <div className="stack">
              {!account.expired && (
                <button className="btn ghost" onClick={() => setSheet('password')}>
                  Change password
                </button>
              )}
              <button
                className="btn ghost"
                onClick={async () => {
                  toast((await logOut()) || 'Logged out')
                  go('/', true)
                }}
              >
                Log out
              </button>
            </div>
            {!account.expired && (
              <button className="link danger" onClick={() => setSheet('delete')}>
                Delete account
              </button>
            )}
          </>
        )}
        {auth && (
          <Sheet title={auth === 'signup' ? 'Create account' : 'Log in'} onClose={() => setAuth(null)}>
            <AuthForm
              key={auth}
              mode={auth}
              onMode={setAuth}
              onDone={() => {
                setAuth(null)
                toast('Your trips are saved to your account')
              }}
            />
          </Sheet>
        )}
        {sheet && <PasswordSheet kind={sheet} onClose={() => setSheet(null)} />}
        {!account && (
          <button className="link danger" onClick={() => setSure(true)}>
            Clear everything on this phone
          </button>
        )}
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

function PasswordSheet({ kind, onClose }: { kind: 'password' | 'delete'; onClose: () => void }) {
  const [now, setNow] = useState(''),
    [next, setNext] = useState(''),
    [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const del = kind === 'delete'
  return (
    <Sheet title={del ? 'Delete account?' : 'Change password'} onClose={onClose}>
      <form
        className="auth"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          const problem = await (del ? deleteAccount(now) : changePassword(now, next))
          setBusy(false)
          setError(problem)
          if (problem) return
          toast(del ? 'Account deleted' : 'Password changed')
          onClose()
          if (del) go('/', true)
        }}
      >
        <p>
          {del
            ? 'Your account and the trips saved in it are deleted for good. Trips you shared stay with your group.'
            : 'You’ll be logged out on your other devices.'}
        </p>
        <Password
          label="Current password"
          value={now}
          onChange={setNow}
          show={show}
          setShow={setShow}
          isNew={false}
        />
        {!del && (
          <Password
            label="New password"
            value={next}
            onChange={setNext}
            show={show}
            setShow={setShow}
            isNew
          />
        )}
        {error && (
          <p className="problem" role="alert">
            {error}
          </p>
        )}
        <button className="btn" disabled={busy}>
          {del ? 'Delete account' : 'Change password'}
        </button>
      </form>
    </Sheet>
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

export const Credits = () => (
  <>
    <Header back="/you" title="Photo credits" sub="Real places, by real photographers" />
    <main className="page">
      <p>
        Every photo comes from Wikimedia Commons and is free to reuse with credit. The app resizes them and
        crops them to fit the screen.
      </p>
      <ul className="credits">
        {photos.map((p) => (
          <li key={p.id}>
            <span className="thumb">
              <Photo photo={p} sizes="110px" />
            </span>
            <span>
              <strong>{p.caption}</strong>
              <span>
                {p.by},{' '}
                <a href={licencePage(p)} target="_blank" rel="noreferrer">
                  {p.licence}
                </a>
              </span>
              <a href={sourcePage(p)} target="_blank" rel="noreferrer">
                Original photo
              </a>
            </span>
          </li>
        ))}
      </ul>
    </main>
  </>
)
