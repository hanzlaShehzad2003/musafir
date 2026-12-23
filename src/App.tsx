import { useEffect } from 'react'
import { Compass, Map, Sparkles, User } from 'lucide-react'
import { ArchDefs } from './Photo'
import { useStore } from './store'
import { Toaster, useRoute } from './ui'
import { Compare, Explore, PackagePage, Results } from './Explore'
import { HotelsPage } from './Hotels'
import { Join, TripPage, Trips } from './Trips'
import { TripSheet } from './Plan'
import { view } from './logic'
import { Ask } from './Ask'
import { Welcome } from './Welcome'
import { Credits, Desk, You } from './You'

export default function App() {
  const s = useStore()
  const [page, a, b, ...more] = useRoute()
  useEffect(() => {
    document.title = 'Musafir: plan and book group trips'
  }, [])
  useEffect(() => {
    const dark = matchMedia('(prefers-color-scheme: dark)')
    const apply = () =>
      (document.documentElement.dataset.theme =
        s.theme === 'auto' ? (dark.matches ? 'dark' : 'light') : s.theme)
    apply()
    dark.addEventListener('change', apply)
    return () => dark.removeEventListener('change', apply)
  }, [s.theme])
  let body
  if (!s.me) body = <Welcome joining={page === 'join'} />
  else if (page === 'results') body = <Results />
  else if (page === 'package') body = <PackagePage id={a} />
  else if (page === 'hotels') body = <HotelsPage key={[a, b, ...more].join()} at={[a, b, ...more]} />
  else if (page === 'compare') body = <Compare />
  else if (page === 'trips') body = <Trips />
  else if (page === 'trip') body = <TripPage key={a} id={a} tab={b || 'options'} />
  else if (page === 'join') body = <Join key={a} id={a} />
  else if (page === 'sheet' && s.trips[a]) body = <TripSheet t={s.trips[a]} v={view(s.trips[a])} />
  else if (page === 'ask') body = <Ask />
  else if (page === 'you') body = <You />
  else if (page === 'desk') body = <Desk />
  else if (page === 'photos') body = <Credits />
  else body = <Explore />
  const tab = ['trips', 'trip', 'join', 'sheet'].includes(page)
    ? 2
    : ['you', 'desk', 'photos'].includes(page)
      ? 3
      : page === 'ask'
        ? 1
        : 0
  return (
    <>
      <ArchDefs />
      <div className="app">
        {body}
        {s.me && (
          <nav className="tabs" aria-label="Main">
            {(
              [
                ['/', 'Explore', Compass],
                ['/ask', 'Ask', Sparkles],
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
