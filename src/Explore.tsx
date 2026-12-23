import { useState } from 'react'
import {
  AlertTriangle,
  Heart,
  BedDouble,
  Bus,
  CalendarDays,
  Check,
  ChevronRight,
  MapPin,
  Scale,
  Search as SearchIcon,
  SlidersHorizontal,
  Sparkles,
  Users,
  Utensils,
  X,
} from 'lucide-react'
import { destinations, getAgency, getDest, getPkg, itinerary, packages, type Package } from './data'
import {
  addDays,
  fit,
  fmtDate,
  iso,
  nightsBetween,
  plural,
  rs,
  search,
  view,
  type Fit,
  type Kind,
  type Sort,
} from './logic'
import { Money } from './Extras'
import { Stays } from './Hotels'
import { RoadWeather } from './RoadWeather'
import { RouteMap } from './RouteMap'
import { Cover, Gallery } from './Photo'
import { createTrip, get, patch, set, useStore, whoAmI } from './store'
import { Empty, go, Header, Rating, Sheet, Stepper, toast } from './ui'

export const kinds: [Kind, string][] = [
  ['solo', 'Solo'],
  ['family', 'Family'],
  ['friends', 'Friends'],
  ['colleagues', 'Colleagues'],
]
const setSearch = (p: Partial<ReturnType<typeof get>['search']>) =>
  set((s) => ({ search: { ...s.search, ...p } }))

export function Explore() {
  const { me, search: q } = useStore()
  const [pick, setPick] = useState(false)
  const nights = nightsBetween(q.start, q.end)
  const month = new Date().getMonth()
  const now = destinations.filter((d) => d.months.includes(month)),
    later = destinations.filter((d) => !d.months.includes(month))
  const card = (d: (typeof destinations)[number], big = false) => {
    const from = Math.min(...packages.filter((p) => p.dest === d.id).map((p) => p.price))
    return (
      <button
        key={d.id}
        className="place"
        onClick={() => {
          setSearch({ dest: d.id })
          go('/results')
        }}
      >
        <Cover dest={d.id} sizes={big ? '500px' : '320px'} />
        <span>
          <strong>{d.name}</strong>
          {big && <span>{d.line}</span>}
          <span>from {rs(from)}</span>
        </span>
      </button>
    )
  }
  return (
    <>
      <Header title={`Where to, ${me!.name}?`} photo={(now[0] ?? destinations[0]).id} tall>
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault()
            go('/results')
          }}
        >
          <button type="button" className="field wide" onClick={() => setPick(true)}>
            <MapPin size={20} />
            <span>
              <small>Destination</small>
              {getDest(q.dest)?.name ?? 'Anywhere'}
            </span>
            <ChevronRight size={18} />
          </button>
          <label className="field">
            <span>
              <small>Leave</small>
              <input
                type="date"
                value={q.start}
                min={iso(new Date())}
                required
                onChange={(e) => {
                  const v = e.target.value
                  if (v) setSearch({ start: v, end: q.end > v ? q.end : addDays(v, Math.max(1, nights)) })
                }}
              />
            </span>
          </label>
          <label className="field">
            <span>
              <small>Return, {plural(nights, 'night')}</small>
              <input
                type="date"
                value={q.end}
                min={addDays(q.start, 1)}
                required
                onChange={(e) => e.target.value > q.start && setSearch({ end: e.target.value })}
              />
            </span>
          </label>
          <div className="seg wide" role="radiogroup" aria-label="Who is going">
            {kinds.map(([k, l]) => (
              <button
                type="button"
                role="radio"
                aria-checked={q.kind === k}
                key={k}
                onClick={() => setSearch({ kind: k, people: k === 'solo' ? 1 : Math.max(2, q.people) })}
              >
                {l}
              </button>
            ))}
          </div>
          {q.kind !== 'solo' && (
            <div className="field wide row">
              <span>Travellers</span>
              <Stepper
                label="Travellers"
                value={q.people}
                min={2}
                max={30}
                onChange={(people) => setSearch({ people })}
              />
            </div>
          )}
          <label className="field wide budget">
            <span className="row">
              <span>Budget per person</span>
              <b>{rs(q.budget)}</b>
            </span>
            <input
              type="range"
              min={15000}
              max={350000}
              step={5000}
              value={q.budget}
              onChange={(e) => setSearch({ budget: +e.target.value })}
              style={{ '--p': (q.budget - 15000) / 3350 + '%' } as any}
            />
          </label>
          <button className="btn wide">
            <SearchIcon size={20} /> Find packages
          </button>
        </form>
      </Header>
      <main className="page">
        <a className="asklink" href="#/ask">
          <Sparkles size={24} />
          <span>
            <strong>Not sure where to go?</strong>
            Tell Musafir your budget and mood
          </span>
          <ChevronRight size={20} />
        </a>
        <a className="asklink" href="#/hotels">
          <BedDouble size={24} />
          <span>
            <strong>Live hotel prices</strong>
            Compare booking sites for your dates
          </span>
          <ChevronRight size={20} />
        </a>
        <h2>Good to visit this month</h2>
        <div className="reel">{now.map((d) => card(d, true))}</div>
        {later.length > 0 && (
          <>
            <h2>Plan ahead for warmer months</h2>
            <div className="places">{later.map((d) => card(d))}</div>
          </>
        )}
        <p className="note">
          Musafir is a student project. The agencies, prices, ratings and reviews are samples.
        </p>
      </main>
      {pick && <DestPicker onClose={() => setPick(false)} />}
    </>
  )
}

function DestPicker({ onClose }: { onClose: () => void }) {
  const [t, setT] = useState('')
  const hit = destinations.filter((d) =>
    (d.name + ' ' + d.region + ' ' + d.line).toLowerCase().includes(t.trim().toLowerCase()),
  )
  const choose = (dest: string) => {
    setSearch({ dest })
    onClose()
  }
  return (
    <Sheet title="Destination" onClose={onClose}>
      <input
        className="input"
        type="search"
        placeholder="Search a place or region"
        aria-label="Search a place or region"
        value={t}
        onChange={(e) => setT(e.target.value)}
      />
      <div className="menu">
        {!t && (
          <button onClick={() => choose('')}>
            <span className="thumb any">
              <MapPin size={22} />
            </span>
            <span>
              <strong>Anywhere</strong>
              <small>Show every destination</small>
            </span>
          </button>
        )}
        {hit.map((d) => (
          <button key={d.id} onClick={() => choose(d.id)}>
            <span className="thumb">
              <Cover dest={d.id} sizes="100px" />
            </span>
            <span>
              <strong>{d.name}</strong>
              <small>{d.region}</small>
            </span>
          </button>
        ))}
        {!hit.length && <p className="soft pad">No packages for “{t}” yet. Try Hunza, Swat or Istanbul.</p>}
      </div>
    </Sheet>
  )
}

export const warnings = (f: Fit, start: string) =>
  [
    f.offSeason &&
      `${f.offSeason} in ${new Date(start + 'T12:00').toLocaleDateString('en-GB', { month: 'long' })}`,
    f.over && `${rs(f.over)} over budget per person`,
    f.extraNights && `Needs ${plural(f.extraNights, 'more night')}`,
    f.tooMany && `Takes up to ${f.pkg.maxGroup} people`,
  ].filter(Boolean) as string[]

const toggleSaved = (id: string) => {
  const on = get().saved.includes(id)
  set((s) => ({ saved: on ? s.saved.filter((x) => x !== id) : [...s.saved, id] }))
  toast(on ? 'Removed from saved' : 'Saved')
}
const factors = [
  ['budget', 'Budget', 35],
  ['dates', 'Dates', 25],
  ['season', 'Season', 20],
  ['group', 'Group size', 10],
  ['rating', 'Rating', 10],
] as const

function Match({ f }: { f: Fit }) {
  return (
    <details className="match">
      <summary>
        <b>{Math.round(f.score)}% match</b>
        <span>See why</span>
      </summary>
      <ul>
        {factors.map(([k, l, max]) => (
          <li key={k}>
            <span>{l}</span>
            <div className="meter">
              <i style={{ width: (f.parts[k] / max) * 100 + '%' }} />
            </div>
            <b>
              {Math.round(f.parts[k])}/{max}
            </b>
          </li>
        ))}
      </ul>
    </details>
  )
}

const toggleCompare = (id: string) => {
  const c = get().compare
  if (c.includes(id)) set(() => ({ compare: c.filter((x) => x !== id) }))
  else if (c.length === 3) toast('You can compare up to 3 packages')
  else set(() => ({ compare: [...c, id] }))
}

export function Results() {
  const { search: q, compare, saved } = useStore()
  const [liked, setLiked] = useState(false)
  const [sort, setSort] = useState<Sort>('match')
  const [only, setOnly] = useState(false)
  const all = search(q, sort, false),
    list = all.filter((f) => (!only || !warnings(f, q.start).length) && (!liked || saved.includes(f.pkg.id)))
  return (
    <>
      <Header
        back="/"
        photo={getDest(q.dest)?.id ?? 'hunza'}
        title={getDest(q.dest)?.name ?? 'Anywhere'}
        sub={`${fmtDate(q.start)} to ${fmtDate(q.end)}, ${plural(q.people, 'person')}, up to ${rs(q.budget)} each`}
      />
      <main className={'page' + (compare.length ? ' has-bar' : '')}>
        <div className="filters">
          <SlidersHorizontal size={18} aria-hidden />
          {(
            [
              ['match', 'Best match'],
              ['price', 'Lowest price'],
              ['rating', 'Top rated'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} className="chip" aria-pressed={sort === k} onClick={() => setSort(k)}>
              {l}
            </button>
          ))}
          <button className="chip" aria-pressed={only} onClick={() => setOnly(!only)}>
            Fits my plan
          </button>
          <button className="chip" aria-pressed={liked} onClick={() => setLiked(!liked)}>
            <Heart size={16} /> Saved
          </button>
        </div>
        {!list.length ? (
          <Empty
            title={liked ? 'No saved packages here' : 'Nothing fits all of that'}
            text={
              liked
                ? 'Open a package and tap the heart to save it.'
                : 'Turn off “Fits my plan”, raise the budget, or give the trip more nights.'
            }
          >
            <button
              className="btn"
              onClick={() => {
                setOnly(false)
                setLiked(false)
              }}
            >
              Show all {all.length} packages
            </button>
          </Empty>
        ) : (
          <ul className="results">
            {list.map((f) => {
              const w = warnings(f, q.start),
                on = compare.includes(f.pkg.id)
              return (
                <li key={f.pkg.id}>
                  <a href={`#/package/${f.pkg.id}`}>
                    <span className="arch">
                      <Cover dest={f.pkg.dest} sizes="200px" />
                    </span>
                    <span className="r-main">
                      <strong>{f.pkg.title}</strong>
                      <span className="soft">{getAgency(f.pkg.agency).name}</span>
                      <span className="soft">
                        {plural(f.pkg.nights, 'night')}, {f.pkg.travel.toLowerCase()}
                      </span>
                      <Rating n={f.pkg.rating} count={f.pkg.ratings} />
                      <span className="pct">{Math.round(f.score)}% match</span>
                    </span>
                  </a>
                  <div className="r-foot">
                    <span>
                      <b className="price">{rs(f.pkg.price)}</b> <span className="soft">each</span>
                    </span>
                    <button className="chip" aria-pressed={on} onClick={() => toggleCompare(f.pkg.id)}>
                      {on ? <Check size={16} /> : <Scale size={16} />} {on ? 'Comparing' : 'Compare'}
                    </button>
                  </div>
                  {w.length > 0 ? (
                    <p className="warn">
                      <AlertTriangle size={16} aria-hidden /> <span>{w.join('. ')}.</span>
                    </p>
                  ) : (
                    <p className="ok">
                      <Check size={16} aria-hidden /> Fits your dates and budget.
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </main>
      {compare.length > 0 && (
        <div className="bar">
          <button className="link" onClick={() => set(() => ({ compare: [] }))}>
            Clear
          </button>
          {compare.length > 1 ? (
            <a className="btn" href="#/compare">
              Compare {compare.length} packages
            </a>
          ) : (
            <span>Pick one more to compare</span>
          )}
        </div>
      )}
    </>
  )
}

export function PackagePage({ id }: { id: string }) {
  const { search: q, saved } = useStore()
  const [add, setAdd] = useState(false)
  const p = getPkg(id)
  if (!p)
    return (
      <>
        <Header back="/results" title="Package not found" />
        <main className="page">
          <Empty title="Nothing here" text="This package may have been renamed.">
            <a className="btn" href="#/">
              Explore trips
            </a>
          </Empty>
        </main>
      </>
    )
  const d = getDest(p.dest)!,
    a = getAgency(p.agency),
    f = fit(p, q),
    w = warnings(f, q.start)
  return (
    <>
      <div className="hero">
        <Gallery dest={p.dest} />
        <button
          className="round"
          onClick={() => (history.length > 1 ? history.back() : go('/results'))}
          aria-label="Back"
        >
          <X size={22} />
        </button>
        <button
          className="round heart"
          aria-pressed={saved.includes(p.id)}
          aria-label="Save this package"
          onClick={() => toggleSaved(p.id)}
        >
          <Heart size={21} fill={saved.includes(p.id) ? 'currentColor' : 'none'} />
        </button>
      </div>
      <main className="page has-bar detail">
        <h1>{p.title}</h1>
        <p className="soft">
          {d.name}, {d.region}
        </p>
        <Rating n={p.rating} count={p.ratings} />
        {w.map((x) => (
          <p className="warn" key={x}>
            <AlertTriangle size={16} aria-hidden /> {x}.
          </p>
        ))}
        <Match f={f} />
        <ul className="facts">
          <li>
            <CalendarDays />
            {plural(p.nights, 'night')}. Season: {d.season}
          </li>
          <li>
            <Bus />
            {p.travel}
          </li>
          <li>
            <BedDouble />
            {p.stay}
          </li>
          <li>
            <Utensils />
            {p.meals}
          </li>
          <li>
            <Users />
            Up to {p.maxGroup} people
          </li>
        </ul>
        <h2>Day by day</h2>
        <ol className="days">
          {itinerary(p).map((x, i) => (
            <li key={i}>
              <b>Day {i + 1}</b>
              <span>{x}</span>
            </li>
          ))}
        </ol>
        <h2>The route</h2>
        <RouteMap key={p.dest} dest={p.dest} />
        <RoadWeather dest={p.dest} />
        <Stays dest={p.dest} start={q.start} nights={p.nights} people={q.people} />
        <Money dest={p.dest} />
        <h2>What the price covers</h2>
        <ul className="covers">
          {p.includes.map((x) => (
            <li key={x}>
              <Check size={18} aria-label="Included" />
              {x}
            </li>
          ))}
          {p.excludes.map((x) => (
            <li key={x} className="no">
              <X size={18} aria-label="Not included" />
              {x}
            </li>
          ))}
        </ul>
        <h2>Run by {a.name}</h2>
        <p>
          Based in {a.city} since {a.since}. {a.reply}.
        </p>
        <h2>Reviews</h2>
        {d.reviews.map((r) => (
          <blockquote key={r.by}>
            <p>{r.text}</p>
            <footer>
              {r.by} gave {r.stars} out of 5
            </footer>
          </blockquote>
        ))}
        <p className="note">Sample agency and sample reviews, written for this student project.</p>
      </main>
      <div className="bar">
        <span>
          <b className="price">{rs(f.total)}</b>
          <br />
          <small>
            for {plural(q.people, 'person')}, {rs(p.price)} each
          </small>
        </span>
        <button className="btn" onClick={() => setAdd(true)}>
          Add to a trip
        </button>
      </div>
      {add && <AddSheet p={p} onClose={() => setAdd(false)} />}
    </>
  )
}

function AddSheet({ p, onClose }: { p: Package; onClose: () => void }) {
  const { search: q, trips } = useStore()
  const dest = getDest(p.dest)!
  const open = Object.values(trips).filter((t) => !view(t).request && !view(t).chosen)
  const [name, setName] = useState(
    `${dest.name} ${{ solo: 'solo trip', family: 'with family', friends: 'with friends', colleagues: 'with the office' }[q.kind]}`,
  )
  const put = (id: string) => {
    const t = get().trips[id]
    if (t.fields['o:' + p.id]) toast('Already in this trip')
    else {
      patch(id, { ['o:' + p.id]: { by: whoAmI(t), at: Date.now() } })
      toast('Added to ' + t.fields.meta.name)
    }
    onClose()
    go(`/trip/${id}/options`)
  }
  return (
    <Sheet title="Add to a trip" onClose={onClose}>
      {open.length > 0 && (
        <div className="menu">
          {open.map((t) => {
            const v = view(t)
            return (
              <button key={t.id} onClick={() => put(t.id)}>
                <span className="thumb">
                  <Cover dest={(getPkg(v.options[0]?.id) ?? p).dest} sizes="100px" />
                </span>
                <span>
                  <strong>{v.meta.name}</strong>
                  <small>
                    {fmtDate(v.meta.start)} to {fmtDate(v.meta.end)}, {plural(v.options.length, 'option')}
                  </small>
                </span>
              </button>
            )
          })}
        </div>
      )}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) put(createTrip({ ...q, name: name.trim() }))
        }}
      >
        <label>
          {open.length ? 'Or start a new trip' : 'Trip name'}
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            required
          />
        </label>
        <button className="btn">Create trip</button>
      </form>
    </Sheet>
  )
}

export function Compare() {
  const { compare, search: q } = useStore()
  const ps = compare.map(getPkg).filter(Boolean) as Package[]
  if (ps.length < 2)
    return (
      <>
        <Header back="/results" title="Compare" />
        <main className="page">
          <Empty
            title="Pick at least two packages"
            text="Tap Compare on the packages you like and they will line up here."
          >
            <a className="btn" href="#/results">
              Back to packages
            </a>
          </Empty>
        </main>
      </>
    )
  const low = Math.min(...ps.map((p) => p.price)),
    top = Math.max(...ps.map((p) => p.rating))
  const rows: [string, (p: Package) => React.ReactNode][] = [
    [
      'Price each',
      (p) => (
        <>
          <b>{rs(p.price)}</b>
          {p.price === low && <em>Lowest</em>}
        </>
      ),
    ],
    [`Total for ${q.people}`, (p) => rs(p.price * q.people)],
    [
      'Rating',
      (p) => (
        <>
          <Rating n={p.rating} />
          {p.rating === top && <em>Highest</em>}
        </>
      ),
    ],
    ['Nights', (p) => p.nights],
    ['Travel', (p) => p.travel],
    ['Stay', (p) => p.stay],
    ['Meals', (p) => p.meals],
    ['Not included', (p) => p.excludes.join(', ')],
    ['Watch out', (p) => warnings(fit(p, q), q.start).join('. ') || 'Fits your plan'],
    ['Agency', (p) => getAgency(p.agency).name],
  ]
  return (
    <>
      <Header back="/results" title="Compare" />
      <main className="page">
        <div className="table">
          <table>
            <thead>
              <tr>
                <td />
                {ps.map((p) => (
                  <th scope="col" key={p.id}>
                    <a href={'#/package/' + p.id}>
                      <span className="arch">
                        <Cover dest={p.dest} sizes="200px" />
                      </span>
                      {p.title}
                    </a>
                    <button className="link" onClick={() => toggleCompare(p.id)}>
                      Remove
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([l, fn]) => (
                <tr key={l}>
                  <th scope="row">{l}</th>
                  {ps.map((p) => (
                    <td key={p.id}>{fn(p)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </>
  )
}
