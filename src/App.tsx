import { useEffect, useState } from 'react'
import { Compass, Map, User } from 'lucide-react'
import { ArchDefs, Truck } from './Scene'
import { set, uid, useStore } from './store'
import { Toaster, useRoute } from './ui'
import { Compare, Explore, PackagePage, Results } from './Explore'
import { Join, TripPage, Trips } from './Trips'
import { Desk, You } from './You'

export default function App() {
  const s = useStore()
  const [page, a, b] = useRoute()
  const [leaving, setLeaving] = useState(false)
  useEffect(() => {
    document.title = 'Musafir: plan and book group trips'
  }, [])
  let body
  if (!s.me || leaving)
    body = (
      <Welcome
        joining={page === 'join'}
        leaving={leaving}
        start={(name) => {
          set(() => ({ me: { id: uid(), name } }))
          if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setLeaving(true)
            setTimeout(() => setLeaving(false), 900)
          }
        }}
      />
    )
  else if (page === 'results') body = <Results />
  else if (page === 'package') body = <PackagePage id={a} />
  else if (page === 'compare') body = <Compare />
  else if (page === 'trips') body = <Trips />
  else if (page === 'trip') body = <TripPage key={a} id={a} tab={b || 'options'} />
  else if (page === 'join') body = <Join key={a} id={a} />
  else if (page === 'you') body = <You />
  else if (page === 'desk') body = <Desk />
  else body = <Explore />
  const tab = ['trips', 'trip', 'join'].includes(page) ? 1 : ['you', 'desk'].includes(page) ? 2 : 0
  return (
    <>
      <ArchDefs />
      <div className="app">
        {body}
        {s.me && !leaving && (
          <nav className="tabs" aria-label="Main">
            {(
              [
                ['/', 'Explore', Compass],
                ['/trips', 'Trips', Map],
                ['/you', 'You', User],
              ] as const
            ).map(([href, label, Icon], i) => (
              <a key={href} href={'#' + href} aria-current={tab === i ? 'page' : undefined}>
                <Icon size={23} />
                <span>{label}</span>
              </a>
            ))}
          </nav>
        )}
        <Toaster />
      </div>
    </>
  )
}

function Welcome({
  start,
  leaving,
  joining,
}: {
  start: (n: string) => void
  leaving: boolean
  joining: boolean
}) {
  const [name, setName] = useState('')
  return (
    <main className={'welcome' + (leaving ? ' leaving' : '')}>
      <div className="mark">
        <span lang="ur" dir="rtl">
          مسافر
        </span>
        <h1>Musafir</h1>
        <p>
          {joining
            ? 'Your group is waiting. Add your name to join the trip.'
            : 'Pick a trip together, book it, and split the cost.'}
        </p>
      </div>
      <div className="road">
        <Truck />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) start(name.trim())
        }}
      >
        <label htmlFor="name">Your name</label>
        <input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={24}
          autoComplete="given-name"
          placeholder="What your group calls you"
          required
        />
        <button className="btn">{joining ? 'Continue' : 'Start planning'}</button>
      </form>
    </main>
  )
}
