import { useEffect, useRef, useState } from 'react'
import { BedDouble, ExternalLink, Fuel, Hospital, LocateFixed, Mountain, Utensils } from 'lucide-react'
import type { SceneKind } from './data'
import { driveTime, guides, mapsLink } from './guide'
import type { drawRoute, Place, Road } from './map'
import { toast } from './ui'

const kinds = [
  ['hospital', 'Hospitals', Hospital],
  ['hotel', 'Hotels', BedDouble],
  ['food', 'Food', Utensils],
  ['fuel', 'Fuel', Fuel],
] as const

export function RouteMap({ dest }: { dest: SceneKind }) {
  const { stops } = guides[dest]
  const box = useRef<HTMLDivElement>(null),
    map = useRef<ReturnType<typeof drawRoute>>(null)
  const [road, setRoad] = useState<Road>(),
    [all, setAll] = useState<Place[]>([]),
    [kind, setKind] = useState<Place['kind'] | null>(null),
    [terrain, setTerrain] = useState(false)
  useEffect(() => {
    let live = true
    import('./map').then(
      (m) => {
        if (!live || !box.current) return
        const r = m.roadOf(dest)
        setRoad(r)
        setAll(m.placesOf(dest))
        map.current = m.drawRoute(box.current, stops, r)
      },
      () => {},
    )
    return () => {
      live = false
      map.current?.remove()
      map.current = null
    }
  }, [dest, stops])
  const shown = all.filter((p) => p.kind === kind)
  const total = road?.legs.reduce((a, l) => ({ km: a.km + l.km, min: a.min + l.min }))
  const locate = () => {
    if (!navigator.geolocation) return toast('This phone can’t share its location')
    navigator.geolocation.getCurrentPosition(
      (p) => map.current?.here(p.coords.latitude, p.coords.longitude),
      () => toast('Allow location for this site to see where you are'),
      { timeout: 10000, maximumAge: 60000 },
    )
  }
  return (
    <figure className="map">
      {total && (
        <p className="drive">
          <b>{total.km} km</b> by road, about <b>{driveTime(total.min)}</b> of driving
        </p>
      )}
      <div
        ref={box}
        className="map-box"
        role="application"
        aria-label={'Map of the route: ' + stops.map((x) => x.name).join(', then ')}
      />
      <div className="filters map-tools">
        {kinds
          .filter(([k]) => all.some((p) => p.kind === k))
          .map(([k, label, Icon]) => (
            <button
              key={k}
              className="chip"
              aria-pressed={kind === k}
              onClick={() => {
                const next = kind === k ? null : k
                setKind(next)
                map.current?.show(all.filter((p) => p.kind === next))
              }}
            >
              <Icon size={17} /> {label}
            </button>
          ))}
        <button
          className="chip"
          aria-pressed={terrain}
          onClick={() => {
            map.current?.terrain(!terrain)
            setTerrain(!terrain)
          }}
        >
          <Mountain size={17} /> Terrain
        </button>
        <button className="chip" onClick={locate}>
          <LocateFixed size={17} /> Where I am
        </button>
      </div>
      {shown.length > 0 && (
        <ul className="nearby">
          {shown.map((p, i) => (
            <li key={i}>
              <span>
                <strong>{p.name}</strong>
                <span className="soft">
                  {p.km < 1 ? 'Under 1 km' : Math.round(p.km) + ' km'} from {p.near}
                </span>
              </span>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`}
                target="_blank"
                rel="noreferrer"
              >
                Directions
              </a>
            </li>
          ))}
        </ul>
      )}
      <ol className="stops">
        {stops.map((x, i) => (
          <li key={x.name}>
            <b>{i + 1}</b>
            {x.name}
            {i > 0 && road?.legs[i - 1] && <small> {road.legs[i - 1].km} km</small>}
          </li>
        ))}
      </ol>
      <figcaption>
        {road
          ? 'Times are without stops or traffic. ' +
            (guides[dest].pack.includes('First aid kit') ? 'Mountain roads can close in snow or rain. ' : '')
          : 'Lines join the stops in order, not the exact road. '}
        <a href={mapsLink(stops)} target="_blank" rel="noreferrer">
          Open in Google Maps <ExternalLink size={14} />
        </a>
      </figcaption>
    </figure>
  )
}
