import { useEffect, useRef, useState } from 'react'
import { ChevronRight, ExternalLink, Map as MapIcon, RefreshCw } from 'lucide-react'
import { destinations, getDest, type SceneKind } from './data'
import { fetchHotels, roomsFor, sortHotels, type Hotel, type Hotels, type HotelSort } from './hotelPrices'
import { addDays, fmtDate, iso, nightsBetween, plural, rs } from './logic'
import { useStore } from './store'
import { Empty, Header, Rating, Stepper } from './ui'

function useHotels(dest: SceneKind, from: string, nights: number, on = true) {
  const [data, setData] = useState<Hotels | null>(null),
    [error, setError] = useState(''),
    [n, setN] = useState(0)
  useEffect(() => {
    if (!on) return
    let live = true
    setData(null)
    setError('')
    fetchHotels(dest, from, addDays(from, nights)).then(
      (x) => live && setData(x),
      (e) =>
        live &&
        setError(navigator.onLine ? e.message : 'You’re offline. Prices load when you’re back online.'),
    )
    return () => {
      live = false
    }
  }, [dest, from, nights, on, n])
  return { data, error, retry: () => setN(n + 1) }
}
const clock = (t: number) =>
  new Date(t).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })

const Waiting = ({ rows }: { rows: number }) => (
  <div role="status">
    <p className="soft">Checking prices on the booking sites. This can take 10 seconds.</p>
    <ul className="hotels waiting" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i}>
          <i />
          <i />
        </li>
      ))}
    </ul>
  </div>
)
const Failed = ({ text, retry }: { text: string; retry: () => void }) => (
  <div className="failed">
    <p>{text}</p>
    <button className="link" onClick={retry}>
      <RefreshCw size={16} /> Try again
    </button>
  </div>
)

function HotelRow({ h, nights, rooms, open }: { h: Hotel; nights: number; rooms: number; open?: boolean }) {
  const best = h.offers[0]
  return (
    <li className={open ? 'picked' : undefined} id={'h-' + h.id}>
      <div className="h-top">
        <div>
          <h3>{h.name}</h3>
          {h.reviews > 0 ? (
            <Rating n={h.rating} count={h.reviews} />
          ) : (
            <span className="soft">No reviews yet</span>
          )}
          <span className="soft">
            {h.km < 1 ? 'In' : `${Math.round(h.km)} km from`} {h.near}
            {h.breakfast && ', breakfast included'}
          </span>
        </div>
        {best && (
          <p>
            <b className="price">{rs(best.price)}</b>
            <small>a night on {best.site}</small>
          </p>
        )}
      </div>
      {best ? (
        <p className="h-total">
          {rs(best.price * nights * rooms)} for {plural(nights, 'night')}, {plural(rooms, 'room')}
        </p>
      ) : (
        <p className="soft">No online price for these dates. Call the hotel or try other dates.</p>
      )}
      <div className="h-foot">
        {h.offers.length > 1 ? (
          <details>
            <summary>Compare {h.offers.length} sites</summary>
            <ul>
              {h.offers.map((o, i) => (
                <li key={o.site + i}>
                  <span>{o.site}</span>
                  <b>{rs(o.price)}</b>
                </li>
              ))}
            </ul>
          </details>
        ) : (
          <span />
        )}
        <a href={h.url} target="_blank" rel="noreferrer" aria-label={'See ' + h.name + ' on Tripadvisor'}>
          Tripadvisor <ExternalLink size={14} />
        </a>
      </div>
    </li>
  )
}
const Source = ({ checked }: { checked: number }) => (
  <p className="soft small">
    Checked at {clock(checked)}. Real prices for one room for two people, before any extra taxes. They can
    change, so confirm on the booking site. Data from Tripadvisor through{' '}
    <a href="https://xotelo.com" target="_blank" rel="noreferrer">
      Xotelo
    </a>
    .
  </p>
)

/** The best three hotels, for the package page and the trip plan. Loads when it scrolls into view. */
export function Stays({
  dest,
  start,
  nights,
  people,
}: {
  dest: SceneKind
  start: string
  nights: number
  people: number
}) {
  const box = useRef<HTMLElement>(null),
    [near, setNear] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver((x) => x.some((y) => y.isIntersecting) && setNear(true), {
      rootMargin: '300px',
    })
    if (box.current) o.observe(box.current)
    return () => o.disconnect()
  }, [])
  const past = start < iso(new Date())
  const { data, error, retry } = useHotels(dest, start, nights, near && !past)
  if (past) return null
  const priced = data?.hotels.filter((h) => h.offers.length) ?? []
  return (
    <section ref={box}>
      <h2>Live hotel prices</h2>
      {error ? (
        <Failed text={error} retry={retry} />
      ) : !data ? (
        <Waiting rows={3} />
      ) : (
        <>
          {priced.length ? (
            <ul className="hotels">
              {priced.slice(0, 3).map((h) => (
                <HotelRow key={h.id} h={h} nights={nights} rooms={roomsFor(people)} />
              ))}
            </ul>
          ) : (
            <p>
              No hotel has an online price from {fmtDate(start)}. Many mountain hotels only take bookings by
              phone.
            </p>
          )}
          <a className="btn ghost gap" href={`#/hotels/${dest}/${start}/${nights}/${people}`}>
            All hotels and map <ChevronRight size={18} />
          </a>
          <Source checked={data.checked} />
        </>
      )}
    </section>
  )
}

function PriceMap({ list, picked, onPick }: { list: Hotel[]; picked: string; onPick: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null),
    map = useRef<{ remove: () => void; pick: (id: string) => void }>(null),
    pick = useRef(onPick)
  pick.current = onPick
  useEffect(() => {
    let live = true
    import('./map').then(
      (m) => {
        if (live && box.current) map.current = m.drawHotels(box.current, list, (id) => pick.current(id))
      },
      () => {},
    )
    return () => {
      live = false
      map.current?.remove()
      map.current = null
    }
  }, [list])
  useEffect(() => map.current?.pick(picked), [picked])
  return (
    <div ref={box} className="map-box" role="application" aria-label="Map of the hotels and their prices" />
  )
}

export function HotelsPage({ at }: { at: string[] }) {
  const { search: q } = useStore()
  const today = iso(new Date())
  const [dest, setDest] = useState(
      () => (getDest(at[0]) ?? getDest(q.dest) ?? destinations.find((d) => d.id === 'lahore')!).id,
    ),
    [from, setFrom] = useState(() => {
      const d = /^\d{4}-\d\d-\d\d$/.test(at[1] ?? '') && !isNaN(Date.parse(at[1])) ? at[1] : q.start
      return d < today ? today : d
    }),
    [nights, setNights] = useState(() =>
      Math.min(14, Math.max(1, Math.round(+at[2]) || nightsBetween(q.start, q.end))),
    ),
    [people, setPeople] = useState(() => Math.min(30, Math.max(1, Math.round(+at[3]) || q.people))),
    [by, setBy] = useState<HotelSort>('rated'),
    [onMap, setOnMap] = useState(true),
    [picked, setPicked] = useState('')
  const { data, error, retry } = useHotels(dest, from, nights)
  const list = data ? sortHotels(data.hotels, by) : [],
    rooms = roomsFor(people),
    name = getDest(dest)!.name
  const choose = (id: string) => {
    setPicked(id)
    document.getElementById('h-' + id)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
  return (
    <>
      <Header back="/" title="Hotels" sub="Live prices from booking sites, in rupees" photo={dest}>
        <div className="search">
          <label className="field wide">
            <span>
              <small>Where</small>
              <select aria-label="Where" value={dest} onChange={(e) => setDest(e.target.value as SceneKind)}>
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <label className="field">
            <span>
              <small>Check in</small>
              <input
                type="date"
                value={from}
                min={today}
                max={addDays(today, 360)}
                required
                onChange={(e) =>
                  e.target.value >= today && e.target.value <= addDays(today, 360) && setFrom(e.target.value)
                }
              />
            </span>
          </label>
          <label className="field">
            <span>
              <small>Nights</small>
              <select aria-label="Nights" value={nights} onChange={(e) => setNights(+e.target.value)}>
                {Array.from({ length: 14 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <div className="field wide row">
            <span>
              Travellers <small>{plural(rooms, 'room')}</small>
            </span>
            <Stepper label="Travellers" value={people} min={1} max={30} onChange={setPeople} />
          </div>
        </div>
      </Header>
      <main className="page">
        {error ? (
          <Failed text={error} retry={retry} />
        ) : !data ? (
          <Waiting rows={5} />
        ) : !list.length ? (
          <Empty title="No hotels found" text={`No hotels are listed online near ${name} right now.`} />
        ) : (
          <>
            <div className="filters">
              {(
                [
                  ['rated', 'Best rated'],
                  ['cheap', 'Cheapest'],
                ] as const
              ).map(([k, label]) => (
                <button key={k} className="chip" aria-pressed={by === k} onClick={() => setBy(k)}>
                  {label}
                </button>
              ))}
              <button className="chip" aria-pressed={onMap} onClick={() => setOnMap(!onMap)}>
                <MapIcon size={17} /> Map
              </button>
            </div>
            {onMap && <PriceMap list={data.hotels} picked={picked} onPick={choose} />}
            <ul className="hotels">
              {list.map((h) => (
                <HotelRow key={h.id} h={h} nights={nights} rooms={rooms} open={h.id === picked} />
              ))}
            </ul>
            <Source checked={data.checked} />
          </>
        )}
      </main>
    </>
  )
}
