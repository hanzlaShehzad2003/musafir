import type { SceneKind } from './data'

/** Stops in travel order: name, latitude, longitude. The last number marks the place used for the weather. */
export interface Stop {
  name: string
  lat: number
  lon: number
}
interface Guide {
  stops: Stop[]
  weather: number
  pack: string[]
}
const s = (name: string, lat: number, lon: number): Stop => ({ name, lat, lon })
const isb = s('Islamabad', 33.684, 73.048)
const cold = ['Warm jacket', 'Gloves and wool cap', 'Thermal layers']
const hills = ['Walking shoes', 'Power bank', 'First aid kit', 'Original CNIC']

export const guides: Record<SceneKind, Guide> = {
  hunza: {
    stops: [
      isb,
      s('Chilas', 35.412, 74.097),
      s('Karimabad', 36.326, 74.669),
      s('Attabad Lake', 36.337, 74.868),
      s('Khunjerab Pass', 36.85, 75.428),
    ],
    weather: 2,
    pack: [...cold, ...hills, 'Sunscreen'],
  },
  skardu: {
    stops: [
      isb,
      s('Chilas', 35.412, 74.097),
      s('Skardu', 35.298, 75.633),
      s('Shigar', 35.424, 75.739),
      s('Deosai Plains', 35.02, 75.4),
    ],
    weather: 2,
    pack: [...cold, ...hills, 'Sunglasses'],
  },
  fairy: {
    stops: [
      isb,
      s('Chilas', 35.412, 74.097),
      s('Raikot Bridge', 35.49, 74.59),
      s('Fairy Meadows', 35.387, 74.579),
    ],
    weather: 3,
    pack: [...cold, ...hills, 'Torch', 'Water bottle'],
  },
  swat: {
    stops: [
      isb,
      s('Mingora', 34.773, 72.36),
      s('Malam Jabba', 34.8, 72.572),
      s('Kalam', 35.49, 72.579),
      s('Mahodand Lake', 35.714, 72.65),
    ],
    weather: 3,
    pack: [...cold, ...hills, 'Snacks for the road'],
  },
  naran: {
    stops: [
      isb,
      s('Balakot', 34.548, 73.353),
      s('Naran', 34.909, 73.651),
      s('Saif ul Malook', 34.877, 73.694),
      s('Babusar Top', 35.146, 74.046),
    ],
    weather: 2,
    pack: ['Warm jacket', 'Rain jacket', ...hills, 'Snacks for the road'],
  },
  neelum: {
    stops: [
      isb,
      s('Muzaffarabad', 34.37, 73.471),
      s('Keran', 34.655, 73.955),
      s('Sharda', 34.793, 74.188),
      s('Kel', 34.826, 74.353),
    ],
    weather: 3,
    pack: ['Warm jacket', 'Rain jacket', ...hills, 'Torch'],
  },
  lahore: {
    stops: [
      s('Lahore Fort', 31.588, 74.315),
      s('Fort Road', 31.587, 74.311),
      s('Wazir Khan Mosque', 31.583, 74.324),
      s('Shalimar Gardens', 31.586, 74.382),
    ],
    weather: 0,
    pack: [
      'Comfortable shoes',
      'Light jacket',
      'Power bank',
      'Head covering for mosques',
      'Cash for food stalls',
    ],
  },
  coast: {
    stops: [
      s('Karachi', 24.861, 67.01),
      s('Mud volcanoes', 25.446, 65.865),
      s('Hingol National Park', 25.5, 65.52),
      s('Kund Malir beach', 25.394, 65.46),
    ],
    weather: 3,
    pack: [
      'Sunscreen',
      'Swimwear',
      'Power bank',
      'Drinking water',
      'Torch',
      'Light jacket for the night',
      'Original CNIC',
    ],
  },
  istanbul: {
    stops: [
      s('Sultanahmet', 41.005, 28.977),
      s('Grand Bazaar', 41.011, 28.968),
      s('Galata', 41.026, 28.974),
      s('Kadıköy', 40.99, 29.025),
      s('Büyükada', 40.874, 29.129),
    ],
    weather: 0,
    pack: [
      'Passport and visa',
      'Travel adapter',
      'Comfortable shoes',
      'Rain jacket',
      'Head covering for mosques',
      'Some Turkish lira',
    ],
  },
  baku: {
    stops: [
      s('Old City', 40.366, 49.837),
      s('Ateshgah', 40.415, 50.009),
      s('Gobustan', 40.11, 49.38),
      s('Gabala', 40.98, 47.85),
    ],
    weather: 0,
    pack: [
      'Passport and visa',
      'Travel adapter',
      'Windproof jacket',
      'Comfortable shoes',
      'Some Azerbaijani manat',
    ],
  },
}

export const mapsLink = (stops: Stop[]) => {
  const at = (x: Stop) => `${x.lat},${x.lon}`
  const q = new URLSearchParams({
    api: '1',
    origin: at(stops[0]),
    destination: at(stops[stops.length - 1]),
    waypoints: stops.slice(1, -1).map(at).join('|'),
  })
  return 'https://www.google.com/maps/dir/?' + q
}

/** Nudges points that are close together so their numbered pins do not overlap. */
export function spread(at: { x: number; y: number }[], gap = 28) {
  const pts = at.map((p) => ({ ...p }))
  for (let round = 0; round < 60; round++)
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i],
          b = pts[j],
          d = Math.hypot(b.x - a.x, b.y - a.y) || 0.01
        if (d >= gap) continue
        const push = (gap - d) / 2,
          ux = (b.x - a.x) / d || 1,
          uy = (b.y - a.y) / d
        a.x -= ux * push
        a.y -= uy * push
        b.x += ux * push
        b.y += uy * push
      }
  return pts
}

/** Unpacks a road line saved in the "encoded polyline" format. */
export function decode(line: string): [number, number][] {
  const out: [number, number][] = []
  let i = 0,
    lat = 0,
    lon = 0
  const next = () => {
    let n = 0,
      shift = 0,
      b
    do {
      b = line.charCodeAt(i++) - 63
      n |= (b & 31) << shift
      shift += 5
    } while (b >= 32)
    return n & 1 ? ~(n >> 1) : n >> 1
  }
  while (i < line.length) {
    lat += next()
    lon += next()
    out.push([lat / 1e5, lon / 1e5])
  }
  return out
}
/** Long drives are rounded to 15 minutes, because road times are estimates. */
export const driveTime = (min: number) => {
  if (min < 60) return `${min} min`
  const m = Math.round(min / 15) * 15
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`
}

export interface Day {
  date: string
  code: number
  hi: number
  lo: number
  rain: number
}
export interface Weather {
  now: number
  code: number
  days: Day[]
}
const seen = new Map<string, Promise<Weather>>()
export function fetchWeather(p: Stop): Promise<Weather> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=16&timezone=auto`
  if (!seen.has(url)) {
    const job = fetch(url).then(async (r) => {
      if (!r.ok) throw new Error('weather ' + r.status)
      const j = await r.json(),
        d = j.daily
      return {
        now: Math.round(j.current.temperature_2m),
        code: j.current.weather_code,
        days: d.time.map((date: string, i: number) => ({
          date,
          code: d.weather_code[i],
          hi: Math.round(d.temperature_2m_max[i]),
          lo: Math.round(d.temperature_2m_min[i]),
          rain: d.precipitation_probability_max[i] ?? 0,
        })),
      }
    })
    job.catch(() => seen.delete(url))
    seen.set(url, job)
  }
  return seen.get(url)!
}
/** Groups the WMO weather codes into the few kinds a traveller cares about. */
export function sky(code: number): 'clear' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm' {
  if (code <= 1) return 'clear'
  if (code <= 3) return 'cloud'
  if (code === 45 || code === 48) return 'fog'
  if (code >= 95) return 'storm'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow'
  return 'rain'
}
export const skyName = {
  clear: 'Clear',
  cloud: 'Cloudy',
  fog: 'Fog',
  rain: 'Rain',
  snow: 'Snow',
  storm: 'Storm',
}

export interface RoadStop {
  name: string
  temp: number
  code: number
  wind: number
  /** Centimetres lying on the ground. */
  snow: number
}
const roads = new Map<Stop[], Promise<RoadStop[]>>()
/** The weather at every stop at this moment. */
export function fetchRoad(stops: Stop[]): Promise<RoadStop[]> {
  if (!roads.has(stops)) {
    const all = (k: 'lat' | 'lon') => stops.map((x) => x[k]).join(',')
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${all('lat')}&longitude=${all('lon')}&current=temperature_2m,weather_code,wind_speed_10m,snow_depth&timezone=auto`
    const job = fetch(url).then(async (r) => {
      if (!r.ok) throw new Error('weather ' + r.status)
      return ((await r.json()) as any[]).map(({ current: c }, i) => ({
        name: stops[i].name,
        temp: Math.round(c.temperature_2m),
        code: c.weather_code,
        wind: Math.round(c.wind_speed_10m),
        snow: Math.round((c.snow_depth ?? 0) * 100),
      }))
    })
    const forget = () => roads.delete(stops)
    job.then(() => setTimeout(forget, 600000), forget)
    roads.set(stops, job)
  }
  return roads.get(stops)!
}
/** Plain warnings for a driver, the most serious first. */
export function roadAdvice(at: RoadStop[]): string[] {
  const names = (test: (x: RoadStop) => boolean) => {
    const n = at.filter(test).map((x) => x.name)
    return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0]
  }
  const storm = names((x) => sky(x.code) === 'storm'),
    snow = names((x) => sky(x.code) === 'snow' || x.snow >= 3),
    fog = names((x) => sky(x.code) === 'fog'),
    wind = names((x) => x.wind >= 50),
    ice = names((x) => x.temp <= 0 && x.snow < 3 && sky(x.code) !== 'snow')
  return [
    storm && `Storm at ${storm}. Wait for it to pass.`,
    snow && `Snow at ${snow}. The road may be closed or need chains.`,
    fog && `Fog at ${fog}. Drive slowly with low beams.`,
    wind && `Strong wind at ${wind}.`,
    ice && `Freezing at ${ice}. Watch for ice on the road.`,
  ].filter((x): x is string => !!x)
}
