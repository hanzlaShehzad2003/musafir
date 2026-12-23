import { useEffect, useState } from 'react'
import {
  Check,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  ExternalLink,
  Plus,
  Printer,
  Snowflake,
  Sun,
  Trash2,
} from 'lucide-react'
import { getAgency, getDest, getPkg, itinerary, type Package } from './data'
import { fetchWeather, guides, mapsLink, project, sky, skyName, type Stop, type Weather } from './guide'
import {
  addDays,
  balances,
  daysUntil,
  fmtDate,
  packing,
  plural,
  rs,
  settle,
  spending,
  tally,
  type Trip,
  type View,
} from './logic'
import { patch, uid } from './store'
import { Avatar, Empty, Header, toast } from './ui'

const icons = {
  clear: Sun,
  cloud: Cloud,
  fog: CloudFog,
  rain: CloudRain,
  snow: Snowflake,
  storm: CloudLightning,
}
const weekday = (s: string) => new Date(s + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short' })

/** The package the plan is built on: the pick, or the one ahead in the vote. */
export const planPackage = (v: View) =>
  getPkg(v.request?.pkg ?? v.chosen ?? tally(v).leaders[0] ?? v.options[0]?.id)

export function Plan({ t, v }: { t: Trip; v: View }) {
  const p = planPackage(v)
  if (!p)
    return (
      <Empty
        title="No plan yet"
        text="Add a package to this trip and its route, weather and day-by-day plan appear here."
      >
        <a className="btn" href="#/results">
          Browse packages
        </a>
      </Empty>
    )
  const g = guides[p.dest]
  return (
    <>
      <Countdown start={v.meta.start} nights={p.nights} />
      {!v.chosen && (
        <p className="note top">Based on {p.title}. The plan changes if the group picks another package.</p>
      )}
      <WeatherCard place={g.stops[g.weather]} start={v.meta.start} nights={p.nights} />
      <h2>The route</h2>
      <RouteMap stops={g.stops} />
      <h2>Day by day</h2>
      <Days p={p} start={v.meta.start} />
      <Packing t={t} v={v} p={p} />
      <a className="btn ghost gap" href={`#/sheet/${t.id}`}>
        <Printer size={19} /> Trip sheet to print or save
      </a>
    </>
  )
}

function Countdown({ start, nights }: { start: string; nights: number }) {
  const n = daysUntil(start)
  const [big, small] =
    n > 0
      ? [String(n), n === 1 ? 'day to go' : 'days to go']
      : n >= -nights
        ? [`Day ${1 - n}`, 'of your trip']
        : ['Done', 'Hope it was a good one']
  return (
    <div className="count">
      <strong>{big}</strong>
      <span>
        {small}
        <br />
        <small>
          {fmtDate(start)} to {fmtDate(addDays(start, nights))}
        </small>
      </span>
    </div>
  )
}

const Days = ({ p, start }: { p: Package; start: string }) => (
  <ol className="days">
    {itinerary(p).map((x, i) => (
      <li key={i}>
        <b>
          {weekday(addDays(start, i))} {fmtDate(addDays(start, i))}
        </b>
        <span>{x}</span>
      </li>
    ))}
  </ol>
)

export function RouteMap({ stops }: { stops: Stop[] }) {
  const pts = project(stops, 360, 230, 34)
  return (
    <figure className="map">
      <svg viewBox="0 0 360 230" role="img" aria-label={'Route: ' + stops.map((x) => x.name).join(', then ')}>
        <rect width="360" height="230" className="map-land" />
        <path
          d="M0 176L44 128L82 164L130 104L176 158L226 92L276 150L318 112L360 152V230H0Z"
          className="map-hill"
        />
        <path d="M0 206C80 184 140 222 220 202S320 190 360 204V230H0Z" className="map-low" />
        <polyline points={pts.map((q) => `${q.x},${q.y}`).join(' ')} className="map-road" />
        <polyline points={pts.map((q) => `${q.x},${q.y}`).join(' ')} className="map-dash" />
        {pts.map((q, i) => (
          <g key={i}>
            <circle cx={q.x} cy={q.y} r="12" className={i === pts.length - 1 ? 'map-end' : 'map-pin'} />
            <text x={q.x} y={q.y + 4.5} textAnchor="middle">
              {i + 1}
            </text>
          </g>
        ))}
      </svg>
      <ol className="stops">
        {stops.map((x, i) => (
          <li key={x.name}>
            <b>{i + 1}</b>
            {x.name}
          </li>
        ))}
      </ol>
      <figcaption>
        A sketch drawn from real coordinates.{' '}
        <a href={mapsLink(stops)} target="_blank" rel="noreferrer">
          Open in Google Maps <ExternalLink size={14} />
        </a>
      </figcaption>
    </figure>
  )
}

function WeatherCard({ place, start, nights }: { place: Stop; start: string; nights: number }) {
  const [w, setW] = useState<Weather | null>(null),
    [err, setErr] = useState(false),
    [n, setN] = useState(0)
  useEffect(() => {
    let live = true
    setErr(false)
    fetchWeather(place).then(
      (x) => live && setW(x),
      () => live && setErr(true),
    )
    return () => {
      live = false
    }
  }, [place, n])
  if (err)
    return (
      <div className="weather">
        <p>Couldn’t load the weather for {place.name}.</p>
        <button className="link" onClick={() => setN(n + 1)}>
          Try again
        </button>
      </div>
    )
  if (!w)
    return (
      <div className="weather">
        <p>Checking the weather in {place.name}…</p>
      </div>
    )
  const end = addDays(start, nights),
    days = w.days.filter((d) => d.date >= start && d.date <= end)
  const kind = sky(w.code),
    Now = icons[kind]
  return (
    <section className="weather">
      <div className="now">
        <Now size={40} />
        <strong>{w.now}°</strong>
        <span>
          {skyName[kind]} in {place.name}
          <br />
          <small>Right now</small>
        </span>
      </div>
      {days.length > 0 ? (
        <ul>
          {days.map((d) => {
            const k = sky(d.code),
              I = icons[k]
            return (
              <li key={d.date}>
                <b>{weekday(d.date)}</b>
                <I size={22} aria-label={skyName[k]} />
                <span>{d.hi}°</span>
                <small>{d.lo}°</small>
              </li>
            )
          })}
        </ul>
      ) : daysUntil(start) > 0 ? (
        <p>The forecast for your dates appears about two weeks before you leave.</p>
      ) : null}
      {days.length > 0 && days.length < nights + 1 && <p>The other days appear closer to the trip.</p>}
      <small>
        Weather data by{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          Open-Meteo
        </a>
      </small>
    </section>
  )
}

function Packing({ t, v, p }: { t: Trip; v: View; p: Package }) {
  const [text, setText] = useState('')
  const items = packing(t),
    done = items.filter((x) => x.done).length
  const add = (names: string[]) => {
    const have = new Set(items.map((x) => x.t.toLowerCase())),
      now = Date.now()
    patch(
      t.id,
      Object.fromEntries(
        names.filter((x) => !have.has(x.toLowerCase())).map((x, i) => ['k:' + uid(), { t: x, at: now + i }]),
      ),
    )
  }
  return (
    <>
      <div className="row head-gap">
        <h2>Packing list</h2>
        {items.length > 0 && (
          <span className="soft">
            {done} of {items.length} packed
          </span>
        )}
      </div>
      {items.length === 0 ? (
        <button
          className="btn"
          onClick={() => {
            add(guides[p.dest].pack)
            toast('Packing list added')
          }}
        >
          Suggest a list for {getDest(p.dest)!.name}
        </button>
      ) : (
        <ul className="pack">
          {items.map(({ id, ...x }) => (
            <li key={id} className={x.done ? 'done' : ''}>
              <label>
                <input
                  type="checkbox"
                  checked={!!x.done}
                  onChange={() => patch(t.id, { ['k:' + id]: { ...x, done: !x.done } })}
                />
                <span>{x.t}</span>
              </label>
              {v.members.length > 1 && (
                <select
                  aria-label={'Who brings ' + x.t}
                  value={x.who ?? ''}
                  onChange={(e) => patch(t.id, { ['k:' + id]: { ...x, who: e.target.value || undefined } })}
                >
                  <option value="">Everyone</option>
                  {v.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                className="round plain"
                aria-label={'Remove ' + x.t}
                onClick={() => patch(t.id, { ['k:' + id]: null })}
              >
                <Trash2 size={17} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="add"
        onSubmit={(e) => {
          e.preventDefault()
          if (text.trim()) {
            add([text.trim()])
            setText('')
          }
        }}
      >
        <input
          className="input"
          aria-label="Add an item"
          placeholder="Add an item"
          maxLength={40}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="btn small">
          <Plus size={17} /> Add
        </button>
      </form>
    </>
  )
}

/** A one-page summary made for paper or PDF. */
export function TripSheet({ t, v }: { t: Trip; v: View }) {
  const p = planPackage(v),
    name = (id: string) => v.members.find((m) => m.id === id)?.name ?? 'Someone'
  const items = packing(t),
    pays = settle(balances(v)),
    total = v.expenses.reduce((s, e) => s + e.amount, 0)
  return (
    <>
      <Header back={`/trip/${t.id}/plan`} title="Trip sheet" />
      <main className="page paper">
        <h1>{v.meta.name}</h1>
        <p>
          {fmtDate(v.meta.start)} to {fmtDate(p ? addDays(v.meta.start, p.nights) : v.meta.end)},{' '}
          {plural(v.request?.people ?? v.meta.people, 'person')}
        </p>
        <button className="btn no-print" onClick={() => window.print()}>
          <Printer size={19} /> Print or save as PDF
        </button>
        {p && (
          <>
            <h2>{p.title}</h2>
            <p>
              {getAgency(p.agency).name}, {rs(p.price)} each. {p.stay}. {p.meals}. {p.travel}.
            </p>
            <p>
              {v.request
                ? {
                    sent: 'Booking request sent.',
                    confirmed: 'Booking confirmed.',
                    declined: 'The agency declined.',
                  }[v.request.status]
                : 'Not booked yet.'}
            </p>
            <h2>Plan</h2>
            <Days p={p} start={v.meta.start} />
          </>
        )}
        <h2>Group</h2>
        <p>{v.members.map((m) => m.name).join(', ')}</p>
        {items.length > 0 && (
          <>
            <h2>Packing</h2>
            <ul className="tick">
              {items.map((x) => (
                <li key={x.id}>
                  {x.done ? <Check size={16} aria-label="Packed" /> : <i aria-label="Not packed" />}
                  {x.t}
                  {x.who && ` (${name(x.who)})`}
                </li>
              ))}
            </ul>
          </>
        )}
        {total > 0 && (
          <>
            <h2>Costs</h2>
            <ul className="tick">
              {v.expenses.map((e) => (
                <li key={e.id}>
                  {e.title}, paid by {name(e.by)}
                  <b>{rs(e.amount)}</b>
                </li>
              ))}
            </ul>
            <p>
              <b>Total {rs(total)}</b>
            </p>
            {pays.map((x) => (
              <p key={x.from + x.to}>
                {name(x.from)} pays {name(x.to)} {rs(x.amount)}
              </p>
            ))}
          </>
        )}
        <p className="note">Made with Musafir, a student project. Agencies and prices are samples.</p>
      </main>
    </>
  )
}

export function Spending({ v }: { v: View }) {
  const rows = spending(v),
    top = rows[0]?.amount ?? 0,
    total = rows.reduce((s, r) => s + r.amount, 0)
  if (rows.length < 2) return null
  return (
    <>
      <h2>Where the money went</h2>
      <ul className="spread">
        {rows.map((r) => (
          <li key={r.name}>
            <span>{r.name}</span>
            <b>
              {rs(r.amount)} <small>{Math.round((r.amount / total) * 100)}%</small>
            </b>
            <i style={{ width: (r.amount / top) * 100 + '%' }} />
          </li>
        ))}
      </ul>
      {v.members.length > 1 && (
        <ul className="paidby">
          {v.members.map((m) => {
            const n = v.expenses.filter((e) => e.by === m.id).reduce((s, e) => s + e.amount, 0)
            return (
              <li key={m.id}>
                <Avatar {...m} size={30} />
                <span>{m.name} paid</span>
                <b>{rs(n)}</b>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
