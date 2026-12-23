import { useEffect, useState } from 'react'
import { Check, Copy, MessageCircle, Plus, Send, Share2, Trash2, WifiOff } from 'lucide-react'
import { loadDemo } from './demo'
import { getAgency, getPkg } from './data'
import {
  balances,
  categories,
  fmtDate,
  plural,
  rs,
  settle,
  tally,
  view,
  type Expense,
  type Fields,
  type Trip,
  type View,
} from './logic'
import { Plan, Spending } from './Plan'
import { Cover } from './Photo'
import { get, join, patch, peek, pull, removeTrip, share, uid, useStore, whoAmI } from './store'
import { Avatar, Empty, go, Header, Sheet, Stepper, toast } from './ui'

const status = (v: View) =>
  v.request
    ? { sent: 'Waiting for the agency', confirmed: 'Booking confirmed', declined: 'Agency declined' }[
        v.request.status
      ]
    : v.chosen
      ? 'Ready to request'
      : v.members.length < 2
        ? plural(v.options.length, 'option') + ' saved'
        : `${tally(v).cast} of ${v.members.length} voted`

const tripDest = (v: ReturnType<typeof view>) =>
  (getPkg(v.chosen) ?? getPkg(v.options[0]?.id))?.dest ?? 'hunza'

export function Trips() {
  const { trips } = useStore()
  const list = Object.values(trips)
    .map((t) => ({ t, v: view(t) }))
    .sort((a, b) => a.v.meta.start.localeCompare(b.v.meta.start))
  return (
    <>
      <Header title="Your trips" />
      <main className="page">
        {!list.length ? (
          <Empty
            title="No trips yet"
            text="Find a package you like and add it to a trip. Then invite your group to vote."
          >
            <a className="btn" href="#/">
              Find a package
            </a>
            <button
              className="btn ghost gap"
              onClick={() => {
                loadDemo()
                toast('Two demo trips added')
              }}
            >
              Load demo trips
            </button>
          </Empty>
        ) : (
          <ul className="trips">
            {list.map(({ t, v }) => (
              <li key={t.id}>
                <a href={`#/trip/${t.id}/options`}>
                  <Cover dest={tripDest(v)} sizes="500px" />
                  <div>
                    <strong>{v.meta.name}</strong>
                    <span>
                      {fmtDate(v.meta.start)} to {fmtDate(v.meta.end)}
                    </span>
                    <span className="trip-foot">
                      <b className={'state ' + (v.request?.status ?? '')}>{status(v)}</b>
                      <span className="faces">
                        {v.members.slice(0, 5).map((m) => (
                          <Avatar key={m.id} {...m} size={28} />
                        ))}
                      </span>
                    </span>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}

export function TripPage({ id, tab }: { id: string; tab: string }) {
  const { trips } = useStore()
  const t = trips[id]
  const [online, setOnline] = useState(true)
  useEffect(() => {
    if (!t?.shared) return
    let live = true,
      timer = 0
    const loop = async () => {
      if (!document.hidden) {
        const ok = await pull(id)
        if (live) setOnline(ok)
      }
      if (live) timer = window.setTimeout(loop, 4000)
    }
    void loop()
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [id, t?.shared])
  if (!t)
    return (
      <>
        <Header back="/trips" title="Trip not found" />
        <main className="page">
          <Empty title="This trip is not on this phone" text="Ask the organiser for the invite link.">
            <a className="btn" href="#/trips">
              Your trips
            </a>
          </Empty>
        </main>
      </>
    )
  const v = view(t),
    solo = v.members.length < 2
  const tabs = [
    ['options', solo ? 'Options' : 'Vote'],
    ['booking', 'Booking'],
    ['plan', 'Plan'],
    ['costs', 'Costs'],
    ['people', 'People'],
  ]
  return (
    <>
      <Header
        back="/trips"
        photo={tripDest(v)}
        title={v.meta.name}
        sub={`${fmtDate(v.meta.start)} to ${fmtDate(v.meta.end)}, ${plural(v.request?.people ?? v.meta.people, 'person')}`}
      >
        <nav className="subtabs" aria-label="Trip">
          {tabs.map(([k, l]) => (
            <a key={k} href={`#/trip/${id}/${k}`} aria-current={tab === k ? 'page' : undefined}>
              {l}
            </a>
          ))}
        </nav>
      </Header>
      <main className="page">
        {t.shared && !online && (
          <p className="warn">
            <WifiOff size={16} /> Can’t reach your group. Your changes are saved here and will be sent when
            you’re back online.
          </p>
        )}
        {tab === 'booking' ? (
          <Booking t={t} v={v} />
        ) : tab === 'plan' ? (
          <Plan t={t} v={v} />
        ) : tab === 'costs' ? (
          <Costs t={t} v={v} />
        ) : tab === 'people' ? (
          <People t={t} v={v} />
        ) : (
          <Options t={t} v={v} />
        )}
      </main>
    </>
  )
}

function Options({ t, v }: { t: Trip; v: View }) {
  const mine = whoAmI(t),
    [as, setAs] = useState(mine)
  const { count, leaders, cast } = tally(v),
    solo = v.members.length < 2
  const boss = v.meta.owner === mine,
    name = (id: string) => v.members.find((m) => m.id === id)?.name ?? 'Someone'
  const choose = (pkg: string) => {
    patch(t.id, { chosen: pkg })
    toast(getPkg(pkg)!.title + ' is the pick')
    go(`/trip/${t.id}/booking`)
  }
  if (!v.options.length)
    return (
      <Empty
        title="Nothing to choose from yet"
        text="Add two or three packages so your group has a real choice."
      >
        <a className="btn" href="#/results">
          Browse packages
        </a>
      </Empty>
    )
  const voter = t.shared ? mine : as
  return (
    <>
      {v.chosen ? (
        <div className="callout">
          <p>
            <strong>{getPkg(v.chosen)?.title}</strong> is the pick.
          </p>
          <a className="btn small" href={`#/trip/${t.id}/booking`}>
            Go to booking
          </a>
          {boss && !v.request && (
            <button className="link" onClick={() => patch(t.id, { chosen: null })}>
              Reopen the vote
            </button>
          )}
        </div>
      ) : (
        !solo && (
          <>
            <p className="lead">
              {cast === v.members.length
                ? 'Everyone has voted.'
                : `${cast} of ${v.members.length} have voted.`}{' '}
              {leaders.length > 1 && cast > 1
                ? 'It’s a tie.'
                : leaders.length === 1
                  ? `${getPkg(leaders[0])?.title} leads.`
                  : ''}
            </p>
            {!t.shared && (
              <div className="pass">
                <span id="as">Pass the phone. Voting as</span>
                <div className="chips" role="group" aria-labelledby="as">
                  {v.members.map((m) => (
                    <button
                      key={m.id}
                      className="chip"
                      aria-pressed={as === m.id}
                      onClick={() => setAs(m.id)}
                    >
                      {m.name}
                      {v.votes[m.id] && <Check size={15} aria-label="voted" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )
      )}
      <ul className="options">
        {v.options.map((o) => {
          const p = getPkg(o.id)
          if (!p) return null
          const on = v.votes[voter] === o.id
          return (
            <li key={o.id} className={v.chosen === o.id ? 'won' : ''}>
              <a href={'#/package/' + p.id} className="opt-top">
                <span className="arch">
                  <Cover dest={p.dest} sizes="150px" />
                </span>
                <span>
                  <strong>{p.title}</strong>
                  <span className="soft">
                    {rs(p.price)} each, {plural(p.nights, 'night')}
                  </span>
                  <span className="soft">Added by {name(o.by)}</span>
                </span>
              </a>
              {!solo && (
                <div className="votes">
                  <div className="meter" role="img" aria-label={plural(count[o.id], 'vote')}>
                    <i style={{ width: (count[o.id] / v.members.length) * 100 + '%' }} />
                  </div>
                  <span className="faces">
                    {v.members
                      .filter((m) => v.votes[m.id] === o.id)
                      .map((m) => (
                        <Avatar key={m.id} {...m} size={26} />
                      ))}
                  </span>
                  <b>{plural(count[o.id], 'vote')}</b>
                </div>
              )}
              {!v.chosen && (
                <div className="opt-act">
                  {!solo && (
                    <button
                      className={'btn small' + (on ? ' on' : '')}
                      aria-pressed={on}
                      onClick={() => patch(t.id, { ['v:' + voter]: on ? null : o.id })}
                    >
                      {on ? (
                        <>
                          <Check size={18} /> Voted
                        </>
                      ) : (
                        'Vote for this'
                      )}
                    </button>
                  )}
                  {(boss || solo) && (
                    <button className={solo ? 'btn small' : 'link'} onClick={() => choose(o.id)}>
                      {solo ? 'Choose this' : 'Make it the pick'}
                    </button>
                  )}
                  {(boss || o.by === mine) && (
                    <button
                      className="round plain"
                      aria-label={'Remove ' + p.title}
                      onClick={() => {
                        patch(t.id, { ['o:' + o.id]: null })
                        toast('Removed ' + p.title)
                      }}
                    >
                      <Trash2 size={19} />
                    </button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {!v.chosen && (
        <a className="btn ghost" href="#/results">
          <Plus size={20} /> Add another package
        </a>
      )}
      {solo && v.meta.kind !== 'solo' && (
        <p className="note">
          Travelling with others? Add them under <a href={`#/trip/${t.id}/people`}>People</a> and this turns
          into a vote.
        </p>
      )}
    </>
  )
}

function Booking({ t, v }: { t: Trip; v: View }) {
  const [people, setPeople] = useState(Math.max(v.meta.people, v.members.length)),
    [note, setNote] = useState(''),
    [cost, setCost] = useState(false)
  const r = v.request,
    p = getPkg(r?.pkg ?? v.chosen)
  if (!p)
    return (
      <Empty
        title="No package picked yet"
        text="Once your group settles on one, you can send the booking request from here."
      >
        <a className="btn" href={`#/trip/${t.id}/options`}>
          See the options
        </a>
      </Empty>
    )
  const a = getAgency(p.agency),
    n = r?.people ?? people,
    total = p.price * n,
    title = p.title
  const summary = (
    <>
      <div className="ticket">
        <Cover dest={p.dest} sizes="500px" />
        <div>
          <h2>{p.title}</h2>
          <p className="soft">
            {a.name}, {a.city}
          </p>
          <dl>
            <div>
              <dt>Leave</dt>
              <dd>{fmtDate(v.meta.start)}</dd>
            </div>
            <div>
              <dt>Nights</dt>
              <dd>{p.nights}</dd>
            </div>
            <div>
              <dt>People</dt>
              <dd>{n}</dd>
            </div>
          </dl>
          <p className="total">
            <span>Total</span>
            <b>{rs(total)}</b>
          </p>
        </div>
      </div>
    </>
  )
  if (r) {
    const logged = v.expenses.some((e) => e.title === title)
    return (
      <>
        {summary}
        <ol className="line">
          <li className="done">
            <b>Request sent</b>
            <span>
              {new Date(r.at).toLocaleString('en-GB', {
                day: 'numeric',
                month: 'short',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </span>
          </li>
          <li className={r.status === 'sent' ? 'now' : r.status === 'confirmed' ? 'done' : 'bad'}>
            <b>
              {
                {
                  sent: 'Waiting for ' + a.name,
                  confirmed: a.name + ' confirmed your booking',
                  declined: a.name + ' can’t take this booking',
                }[r.status]
              }
            </b>
            {r.status === 'sent' && <span>{a.reply}</span>}
          </li>
        </ol>
        {r.note && <p className="soft">Your note: {r.note}</p>}
        {r.status === 'sent' && (
          <>
            <p className="note">
              Demo: no real agency receives this. Answer it yourself from the <a href="#/desk">agency desk</a>
              .
            </p>
            <button
              className="btn ghost"
              onClick={() => {
                patch(t.id, { req: null })
                toast('Request cancelled')
              }}
            >
              Cancel request
            </button>
          </>
        )}
        {r.status === 'confirmed' &&
          (logged ? (
            <a className="btn" href={`#/trip/${t.id}/costs`}>
              See shared costs
            </a>
          ) : (
            <button className="btn" onClick={() => setCost(true)}>
              Split the {rs(total)}
            </button>
          ))}
        {r.status === 'declined' && (
          <button
            className="btn"
            onClick={() => {
              patch(t.id, { req: null, chosen: null })
              go(`/trip/${t.id}/options`)
            }}
          >
            Pick another package
          </button>
        )}
        {cost && (
          <ExpenseSheet
            t={t}
            v={v}
            start={{ title, amount: total, c: 'Package' }}
            onClose={() => setCost(false)}
          />
        )}
      </>
    )
  }
  return (
    <>
      {summary}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          patch(t.id, { req: { pkg: p.id, people, note: note.trim(), status: 'sent', at: Date.now() } })
          toast('Request sent')
        }}
      >
        <div className="row">
          <span>Travellers</span>
          <Stepper label="Travellers" value={people} min={1} max={p.maxGroup} onChange={setPeople} />
        </div>
        <label>
          Note for the agency (optional)
          <textarea
            className="input"
            rows={3}
            maxLength={400}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Room sharing, food needs, pickup point"
          />
        </label>
        {people > p.maxGroup && <p className="warn">This package takes up to {p.maxGroup} people.</p>}
        <button className="btn" disabled={people > p.maxGroup}>
          <Send size={19} /> Send booking request
        </button>
        <p className="soft center">You pay nothing now.</p>
      </form>
    </>
  )
}

function Costs({ t, v }: { t: Trip; v: View }) {
  const [add, setAdd] = useState(false),
    mine = whoAmI(t)
  const b = balances(v),
    pays = settle(b),
    my = b[mine] ?? 0,
    name = (id: string) => (id === mine ? 'You' : (v.members.find((m) => m.id === id)?.name ?? 'Someone'))
  const spent = v.expenses.reduce((s, e) => s + e.amount, 0)
  const rows = [
    ...v.expenses.map((e) => ({ at: e.at, e })),
    ...v.payments.map((p) => ({ at: p.at, p })),
  ].sort((x, y) => y.at - x.at) as { at: number; e?: Expense; p?: View['payments'][number] }[]
  return (
    <>
      {!rows.length ? (
        <Empty
          title="No shared costs yet"
          text="Add what someone paid, like fuel or dinner, and Musafir works out who owes whom."
        >
          <button className="btn" onClick={() => setAdd(true)}>
            <Plus size={20} /> Add a cost
          </button>
        </Empty>
      ) : (
        <>
          <div className="balance">
            <p>{my > 0 ? 'You get back' : my < 0 ? 'You owe' : 'You’re all square'}</p>
            {my !== 0 && <strong className={my < 0 ? 'owe' : ''}>{rs(Math.abs(my))}</strong>}
            <p className="soft">The group has spent {rs(spent)}</p>
          </div>
          {pays.length > 0 && (
            <>
              <h2>Settle up</h2>
              <ul className="settle">
                {pays.map((p) => (
                  <li key={p.from + p.to}>
                    <span>
                      <b>{name(p.from)}</b> {p.from === mine ? 'pay' : 'pays'}{' '}
                      <b>{p.to === mine ? 'you' : name(p.to)}</b>
                      <br />
                      {rs(p.amount)}
                    </span>
                    <button
                      className="btn small ghost"
                      onClick={() => {
                        patch(t.id, { ['p:' + uid()]: { ...p, at: Date.now() } })
                        toast('Marked as paid')
                      }}
                    >
                      Mark paid
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <Spending v={v} />
          <div className="row">
            <h2>Costs</h2>
            <button className="btn small" onClick={() => setAdd(true)}>
              <Plus size={18} /> Add a cost
            </button>
          </div>
          <ul className="spend">
            {rows.map(({ e, p }) =>
              e ? (
                <li key={e.id}>
                  <span>
                    <b>{e.title}</b>
                    <br />
                    <span className="soft">
                      {name(e.by)} paid, split {e.among.length} {e.among.length === 1 ? 'way' : 'ways'}
                    </span>
                  </span>
                  <b>{rs(e.amount)}</b>
                  <button
                    className="round plain"
                    aria-label={'Delete ' + e.title}
                    onClick={() => {
                      patch(t.id, { ['x:' + e.id]: null })
                      toast('Deleted ' + e.title)
                    }}
                  >
                    <Trash2 size={18} />
                  </button>
                </li>
              ) : (
                p && (
                  <li key={p.id} className="paid">
                    <span>
                      {name(p.from)} paid {p.to === mine ? 'you' : name(p.to)} back
                    </span>
                    <b>{rs(p.amount)}</b>
                    <button
                      className="round plain"
                      aria-label="Undo this payment"
                      onClick={() => patch(t.id, { ['p:' + p.id]: null })}
                    >
                      <Trash2 size={18} />
                    </button>
                  </li>
                )
              ),
            )}
          </ul>
        </>
      )}
      {add && <ExpenseSheet t={t} v={v} onClose={() => setAdd(false)} />}
    </>
  )
}

function ExpenseSheet({
  t,
  v,
  start,
  onClose,
}: {
  t: Trip
  v: View
  start?: { title: string; amount: number; c: string }
  onClose: () => void
}) {
  const [title, setTitle] = useState(start?.title ?? ''),
    [amount, setAmount] = useState(start ? String(start.amount) : ''),
    [by, setBy] = useState(whoAmI(t)),
    [c, setC] = useState(start?.c ?? 'Travel'),
    [among, setAmong] = useState(v.members.map((m) => m.id))
  const n = Math.round(Number(amount)),
    ok = title.trim() && n > 0 && n < 1e9 && among.length > 0
  return (
    <Sheet title="Add a cost" onClose={onClose}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!ok) return
          patch(t.id, { ['x:' + uid()]: { title: title.trim(), amount: n, by, c, among, at: Date.now() } })
          toast('Cost added')
          onClose()
          go(`/trip/${t.id}/costs`)
        }}
      >
        <label>
          What was it for?
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={50}
            placeholder="Fuel, dinner, jeep"
            required
          />
        </label>
        <label>
          Amount in rupees
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="4500"
            required
          />
        </label>
        <fieldset>
          <legend>Category</legend>
          <div className="chips">
            {categories.map((x) => (
              <button type="button" key={x} className="chip" aria-pressed={c === x} onClick={() => setC(x)}>
                {x}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Who paid?</legend>
          <div className="chips">
            {v.members.map((m) => (
              <button
                type="button"
                key={m.id}
                className="chip"
                aria-pressed={by === m.id}
                onClick={() => setBy(m.id)}
              >
                {m.name}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Split between</legend>
          <div className="chips">
            {v.members.map((m) => {
              const on = among.includes(m.id)
              return (
                <button
                  type="button"
                  key={m.id}
                  className="chip"
                  aria-pressed={on}
                  onClick={() => setAmong(on ? among.filter((x) => x !== m.id) : [...among, m.id])}
                >
                  {on && <Check size={15} />}
                  {m.name}
                </button>
              )
            })}
          </div>
        </fieldset>
        <p className="soft">
          {ok ? `About ${rs(n / among.length)} each` : among.length ? ' ' : 'Pick at least one person'}
        </p>
        <button className="btn" disabled={!ok}>
          Add cost
        </button>
      </form>
    </Sheet>
  )
}

function People({ t, v }: { t: Trip; v: View }) {
  const mine = whoAmI(t),
    boss = v.meta.owner === mine
  const [name, setName] = useState(''),
    [msg, setMsg] = useState(''),
    [busy, setBusy] = useState(false),
    [del, setDel] = useState(false)
  const link = `${location.origin}/#/join/${t.id}`
  const send = async () => {
    try {
      if (navigator.share)
        await navigator.share({ title: v.meta.name, text: `Join “${v.meta.name}” on Musafir`, url: link })
      else {
        await navigator.clipboard.writeText(link)
        toast('Link copied')
      }
    } catch {
      /* closed the share menu */
    }
  }
  const invite = async () => {
    setBusy(true)
    const r = await share(t.id)
    setBusy(false)
    setMsg(
      r === 'ok'
        ? ''
        : r === 'offline'
          ? 'Couldn’t reach the server. Check your connection and try again.'
          : 'Invite links need the group database, which isn’t connected to this site yet. Until then, add people by name and pass the phone to vote.',
    )
  }
  const used = (id: string) =>
    v.expenses.some((e) => e.by === id || e.among.includes(id)) ||
    v.payments.some((p) => p.from === id || p.to === id)
  return (
    <>
      <ul className="people">
        {v.members.map((m) => (
          <li key={m.id}>
            <Avatar {...m} size={42} />
            <span>
              <b>
                {m.name}
                {m.id === mine && ' (you)'}
              </b>
              <br />
              <span className="soft">
                {m.id === v.meta.owner ? 'Organiser' : v.votes[m.id] ? 'Has voted' : 'Hasn’t voted yet'}
              </span>
            </span>
            {boss && m.id !== mine && !used(m.id) && (
              <button
                className="round plain"
                aria-label={'Remove ' + m.name}
                onClick={() => patch(t.id, { ['m:' + m.id]: null, ['v:' + m.id]: null })}
              >
                <Trash2 size={18} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        className="add"
        onSubmit={(e) => {
          e.preventDefault()
          const x = name.trim()
          if (!x) return
          if (v.members.some((m) => m.name.toLowerCase() === x.toLowerCase()))
            return toast(x + ' is already in this trip')
          patch(t.id, { ['m:' + uid()]: { name: x, at: Date.now() } })
          setName('')
          toast(x + ' added')
        }}
      >
        <input
          className="input"
          aria-label="Name"
          placeholder="Add someone by name"
          value={name}
          maxLength={24}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn small">Add</button>
      </form>
      <section className="invite">
        <h2>Vote from everyone’s phone</h2>
        {t.shared ? (
          <>
            <p>Anyone with this link can join, vote and add costs.</p>
            <p className="url">{link}</p>
            <a
              className="btn whatsapp"
              href={`https://wa.me/?text=${encodeURIComponent(`Join “${v.meta.name}” on Musafir and vote for the trip: ${link}`)}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={19} /> Send on WhatsApp
            </a>
            <button className="btn ghost" onClick={send}>
              <Share2 size={19} /> Share another way
            </button>
            <button
              className="link"
              onClick={() =>
                navigator.clipboard.writeText(link).then(
                  () => toast('Link copied'),
                  () => toast('Press and hold the link to copy it'),
                )
              }
            >
              <Copy size={16} /> Copy link
            </button>
          </>
        ) : (
          <>
            <p>
              Create a link to put this trip online, so each person can vote and add costs on their own phone.
            </p>
            <button className="btn" disabled={busy} onClick={invite}>
              {busy ? 'Creating link…' : 'Create invite link'}
            </button>
          </>
        )}
        {msg && (
          <p className="warn" role="alert">
            {msg}
          </p>
        )}
      </section>
      <button className="link danger" onClick={() => setDel(true)}>
        <Trash2 size={17} /> Remove this trip
      </button>
      {del && (
        <Sheet title="Remove this trip?" onClose={() => setDel(false)}>
          <p>
            {t.shared
              ? 'It disappears from this phone. Your group keeps it, and the invite link brings it back.'
              : 'Its votes, booking request and costs are deleted for good.'}
          </p>
          <div className="stack">
            <button
              className="btn"
              onClick={() => {
                removeTrip(t.id)
                go('/trips', true)
              }}
            >
              Remove trip
            </button>
            <button className="btn ghost" onClick={() => setDel(false)}>
              Keep it
            </button>
          </div>
        </Sheet>
      )}
    </>
  )
}

export function Join({ id }: { id: string }) {
  const { me, trips } = useStore()
  const [f, setF] = useState<Fields | null | undefined>(),
    [err, setErr] = useState(false),
    [n, setN] = useState(0)
  const have = !!trips[id]
  useEffect(() => {
    if (have) {
      go(`/trip/${id}/options`, true)
      return
    }
    setErr(false)
    peek(id).then(setF, () => setErr(true))
  }, [id, have, n])
  if (err)
    return (
      <>
        <Header title="Join a trip" />
        <main className="page">
          <Empty title="Couldn’t load the trip" text="Check your connection, then try again.">
            <button className="btn" onClick={() => setN(n + 1)}>
              Try again
            </button>
          </Empty>
        </main>
      </>
    )
  if (f === undefined)
    return (
      <>
        <Header title="Join a trip" />
        <main className="page">
          <p className="lead">Loading the trip…</p>
        </main>
      </>
    )
  if (f === null || !f.meta)
    return (
      <>
        <Header title="Join a trip" />
        <main className="page">
          <Empty title="This invite doesn’t work" text="The link may be cut off. Ask for it again.">
            <a className="btn" href="#/">
              Explore trips
            </a>
          </Empty>
        </main>
      </>
    )
  const v = view({ id, shared: true, pending: {}, fields: f }),
    same = v.members.filter((m) => m.id !== v.meta.owner)
  const twin = same.find((m) => m.name.toLowerCase() === me!.name.toLowerCase())
  const enter = (m: { id: string; name: string }, isNew: boolean) => {
    if (!get().trips[id]) join(id, f, m, isNew)
    toast('You’re in')
  }
  return (
    <>
      <Header
        photo={tripDest(v)}
        title={v.meta.name}
        sub={`${fmtDate(v.meta.start)} to ${fmtDate(v.meta.end)}`}
      />
      <main className="page">
        <p className="lead">
          {v.members.map((m) => m.name).join(', ')} {v.members.length === 1 ? 'is' : 'are'} already on this
          trip.
        </p>
        {twin ? (
          <div className="stack">
            <button className="btn" onClick={() => enter(twin, false)}>
              I’m the {twin.name} on the list
            </button>
            <button className="btn ghost" onClick={() => enter(me!, true)}>
              I’m a different {me!.name}
            </button>
          </div>
        ) : (
          <button className="btn" onClick={() => enter(me!, true)}>
            Join as {me!.name}
          </button>
        )}
        {!twin && same.length > 0 && (
          <>
            <h2>Already on the list?</h2>
            <p className="soft">Pick your name so you aren’t added twice.</p>
            <div className="chips">
              {same.map((m) => (
                <button className="chip" key={m.id} onClick={() => enter(m, false)}>
                  I’m {m.name}
                </button>
              ))}
            </div>
          </>
        )}
      </main>
    </>
  )
}
