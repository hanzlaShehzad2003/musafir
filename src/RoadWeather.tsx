import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Snowflake,
  Sun,
} from 'lucide-react'
import type { SceneKind } from './data'
import { fetchRoad, guides, roadAdvice, sky, skyName, type RoadStop } from './guide'

export const skyIcons = {
  clear: Sun,
  cloud: Cloud,
  fog: CloudFog,
  rain: CloudRain,
  snow: Snowflake,
  storm: CloudLightning,
}
/** The weather at every stop at this moment, with a warning when a stretch looks difficult. */
export function RoadWeather({ dest }: { dest: SceneKind }) {
  const { stops } = guides[dest]
  const [at, setAt] = useState<RoadStop[] | null>(null),
    [err, setErr] = useState(false),
    [n, setN] = useState(0)
  useEffect(() => {
    let live = true
    setErr(false)
    fetchRoad(stops).then(
      (x) => live && setAt(x),
      () => live && setErr(true),
    )
    return () => {
      live = false
    }
  }, [stops, n])
  const warnings = at ? roadAdvice(at) : []
  return (
    <section>
      <h2>Along the way right now</h2>
      {err ? (
        <p>
          Couldn’t load the weather on the route.{' '}
          <button className="link" onClick={() => setN(n + 1)}>
            Try again
          </button>
        </p>
      ) : !at ? (
        <p className="soft">Checking the weather at {stops.length} stops…</p>
      ) : (
        <>
          {warnings.length ? (
            warnings.map((x) => (
              <p className="warn" key={x}>
                <AlertTriangle size={16} aria-hidden /> {x}
              </p>
            ))
          ) : (
            <p className="ok">
              <Check size={16} aria-hidden /> No snow, storms, fog or strong wind at these stops.
            </p>
          )}
          <ul className="along">
            {at.map((x) => {
              const k = sky(x.code),
                I = skyIcons[k]
              return (
                <li key={x.name}>
                  <I size={22} aria-hidden />
                  <span>
                    <strong>{x.name}</strong>
                    <small>
                      {skyName[k]}, wind {x.wind} km/h
                      {x.snow > 0 && `, ${x.snow} cm of snow`}
                    </small>
                  </span>
                  <b>{x.temp}°</b>
                </li>
              )
            })}
          </ul>
          <p className="soft small">
            Weather only, not road closures. Ask locally before you drive. Data by{' '}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Open-Meteo
            </a>
          </p>
        </>
      )}
    </section>
  )
}
