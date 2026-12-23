// Live hotels for a destination: names and ratings from Tripadvisor, room prices from booking sites.
// Both come through the free Xotelo service, which needs no key. Answers are kept for 30 minutes.
import { stops } from './_catalog.js'
import { json } from './_db.js'

const SOURCE = 'https://data.xotelo.com/api/'
// Tripadvisor's codes for the towns people sleep in on each trip.
const TOWNS = {
  hunza: ['g7349278', 'g469409'],
  skardu: ['g317119'],
  fairy: ['g317116'],
  swat: ['g15276370', 'g1652425', 'g7746392'],
  naran: ['g1772449'],
  neelum: ['g8639299', 'g12316019', 'g1137975'],
  lahore: ['g295413'],
  coast: ['g295414', 'g33031380'],
  istanbul: ['g293974'],
  baku: ['g293934'],
}
const DAY = 86400000
const MAX = 12

async function read(path, ms) {
  const r = await fetch(path, { signal: AbortSignal.timeout(ms), headers: { accept: 'application/json' } })
  if (!r.ok) throw new Error('source ' + r.status)
  return r.json()
}
const ask = async (path) => {
  const j = await read(SOURCE + path, 12000)
  if (j.error || !j.result) throw new Error('source ' + (j.error?.message || 'empty'))
  return j.result
}
let dollar
async function rupeesPerDollar() {
  if (dollar && Date.now() < dollar.until) return dollar.value
  const value = (await read('https://open.er-api.com/v6/latest/USD', 6000)).rates.PKR
  if (!(value > 0)) throw new Error('no rate')
  dollar = { value, until: Date.now() + DAY / 4 }
  return value
}
const kmBetween = (a, b) => {
  const r = Math.PI / 180,
    h =
      Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
      Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
/** Keeps real, nearby hotels and puts the ones that many people rated well first. */
export function choose(list, dest) {
  const seen = new Set()
  return list
    .flatMap((h) => {
      const lat = h?.geo?.latitude,
        lon = h?.geo?.longitude
      if (typeof h?.name !== 'string' || !/^g\d+-d\d+$/.test(h.key) || !Number.isFinite(lat + lon)) return []
      const [near] = stops[dest]
        .map((s) => ({ name: s.name, km: kmBetween({ lat, lon }, s) }))
        .sort((a, b) => a.km - b.km)
      if (near.km > 60) return []
      const reviews = h.review_summary?.count || 0,
        rating = reviews ? h.review_summary.rating : 0
      return {
        id: h.key,
        name: h.name.slice(0, 80),
        lat,
        lon,
        near: near.name,
        km: Math.round(near.km * 10) / 10,
        rating,
        reviews,
        breakfast: !!h.merchandising_labels?.includes('Breakfast included'),
        url: /^https:\/\/www\.tripadvisor\.com\//.test(h.url) ? h.url : 'https://www.tripadvisor.com/',
        // A 5.0 from one person should not beat a 4.7 from five hundred.
        score: (rating * reviews + 3.6 * 8) / (reviews + 8),
      }
    })
    .sort((a, b) => b.score - a.score)
    .filter((h) => {
      const name = h.name.toLowerCase()
      return !seen.has(name) && seen.add(name)
    })
    .slice(0, MAX)
}
/** Prices for one room and one night, cheapest first. */
export const offers = (rates, perDollar) =>
  (Array.isArray(rates) ? rates : [])
    .filter((x) => typeof x?.name === 'string' && x.rate > 0)
    .sort((a, b) => a.rate - b.rate)
    .slice(0, 6)
    .map((x) => ({
      site: x.name === 'Official Hotel' ? 'Hotel’s own site' : x.name.slice(0, 40),
      price: Math.round((x.rate * perDollar) / 10) * 10,
    }))

export async function GET(request) {
  const q = new URL(request.url).searchParams
  const dest = q.get('dest'),
    from = q.get('from') || '',
    to = q.get('to') || ''
  const start = Date.parse(from),
    nights = (Date.parse(to) - start) / DAY
  const date = /^\d{4}-\d\d-\d\d$/
  if (!Object.hasOwn(TOWNS, dest) || !date.test(from) || !date.test(to) || !(nights >= 1 && nights <= 30))
    return json({ error: 'Choose a place and dates.' }, 400)
  if (start < Date.now() - 2 * DAY || start > Date.now() + 400 * DAY)
    return json({ error: 'Prices are only available from today up to a year ahead.' }, 400)
  try {
    const [perDollar, ...lists] = await Promise.all([
      rupeesPerDollar(),
      ...TOWNS[dest].map((t) =>
        ask(`list?location_key=${t}&limit=40&offset=0&sort=best_value`).then(
          (x) => x.list,
          () => null,
        ),
      ),
    ])
    if (lists.every((x) => !x)) throw new Error('no hotel list')
    const picked = choose(
      lists.flatMap((x) => x || []),
      dest,
    )
    let failed = 0
    const hotels = await Promise.all(
      picked.map(async ({ score, ...h }) => {
        try {
          const x = await ask(`rates?hotel_key=${h.id}&chk_in=${from}&chk_out=${to}&adults=2&rooms=1`)
          return { ...h, offers: offers(x.rates, perDollar) }
        } catch {
          failed++
          return { ...h, offers: [] }
        }
      }),
    )
    if (failed && failed === picked.length) throw new Error('no prices')
    hotels.sort((a, b) => !!b.offers.length - !!a.offers.length)
    return json({ hotels, checked: Date.now() }, 200, {
      // A partly failed answer is tried again soon.
      'cache-control': `public, max-age=0, s-maxage=${failed ? 60 : 1800}`,
    })
  } catch (e) {
    console.error('hotels', e.message)
    return json({ error: 'The booking sites didn’t answer. Try again in a minute.' }, 503)
  }
}
