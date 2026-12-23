// Fetches the real roads and nearby places for every route once, and saves them with the app.
// That keeps the map quick and avoids loading the free OpenStreetMap services on every visit.
// Run it again after changing stops in src/guide.ts: npm run mapdata
import { readFileSync, writeFileSync } from 'node:fs'
import { loadTs } from './load-ts.mjs'

const { guides } = await loadTs('./src/guide.ts')
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000))
const agent = { 'User-Agent': 'Musafir/3.0 (https://github.com/hanzlaShehzad2003/musafir)' }
const read = (f) => JSON.parse(readFileSync(f, 'utf8'))
const roads = read('src/roads.json'),
  places = read('src/places.json')

async function getJson(url, options = {}) {
  for (let tries = 0; tries < 2; tries++) {
    try {
      const r = await fetch(url, {
        ...options,
        headers: { ...agent, ...options.headers },
        signal: AbortSignal.timeout(60000),
      })
      if (r.ok) return await r.json()
    } catch {
      /* try again */
    }
    await wait(10)
  }
  return null
}
const km = (a, b) =>
  Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 111 * Math.cos((a.lat * Math.PI) / 180))

async function road(stops) {
  const at = stops.map((s) => `${s.lon},${s.lat}`).join(';')
  const r = await getJson(`https://router.project-osrm.org/route/v1/driving/${at}?overview=simplified`)
  const route = r?.code === 'Ok' && r.routes[0]
  if (!route) return null
  return {
    line: route.geometry,
    legs: route.legs.map((l) => ({ km: Math.round(l.distance / 1000), min: Math.round(l.duration / 60) })),
  }
}

const kinds = {
  hospital: '[amenity=hospital]',
  hotel: '[tourism~"^(hotel|guest_house|hostel)$"]',
  food: '[amenity=restaurant]',
  fuel: '[amenity=fuel]',
}
const kindOf = (t) =>
  t.amenity === 'hospital' ? 'hospital' : t.tourism ? 'hotel' : t.amenity === 'fuel' ? 'fuel' : 'food'
const servers = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter']
let down = false // once every server has failed, the other destinations are left for another day
async function near(stops) {
  if (down) return null
  // Stops close together mean a city, where a short walk is enough. Mountain stops need a wider look.
  const city = km(stops[0], stops[1]) < 6
  const around = (s) => `(around:${city ? 1200 : 15000},${s.lat},${s.lon})`
  // The starting city of a long trip has hundreds of everything, so only the places after it are searched.
  const from = city ? stops : stops.slice(1)
  const parts = from.flatMap((s) =>
    Object.values(kinds).map((k) => `nwr${k}[name]${around(s)};out center 150;`),
  )
  const body = new URLSearchParams({ data: `[out:json][timeout:90];${parts.join('')}` })
  let found = null
  for (const url of servers)
    if ((found = await getJson(url, { method: 'POST', body }))?.elements?.length) break
  if (!found?.elements) {
    down = true
    return null
  }
  const all = new Map()
  for (const e of found.elements) {
    const lat = e.lat ?? e.center?.lat,
      lon = e.lon ?? e.center?.lon,
      name = e.tags?.['name:en'] || e.tags?.name
    if (lat === undefined || !name) continue
    const stop = from.map((s) => ({ s, d: km(s, { lat, lon }) })).sort((a, b) => a.d - b.d)[0]
    all.set(e.type + e.id, {
      kind: kindOf(e.tags),
      name,
      lat: +lat.toFixed(5),
      lon: +lon.toFixed(5),
      near: stop.s.name,
      d: stop.d,
    })
  }
  const list = [...all.values()].sort((a, b) => a.d - b.d)
  // The closest three of each kind at each stop.
  return list
    .filter((p) => list.filter((q) => q.kind === p.kind && q.near === p.near).indexOf(p) < 3)
    .map(({ d, ...p }) => ({ ...p, km: +d.toFixed(1) }))
}

for (const [id, { stops }] of Object.entries(guides)) {
  roads[id] = (await road(stops)) ?? roads[id]
  await wait(2)
  places[id] = (await near(stops)) ?? places[id]
  console.log(
    id,
    roads[id] ? roads[id].legs.reduce((a, l) => a + l.km, 0) + ' km' : 'NO ROAD',
    places[id]?.length ?? 'NO PLACES',
  )
  writeFileSync('src/roads.json', JSON.stringify(roads) + '\n')
  writeFileSync('src/places.json', JSON.stringify(places) + '\n')
  await wait(5)
}
