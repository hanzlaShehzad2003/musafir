import type { SceneKind } from './data'

export interface Hotel {
  id: string
  name: string
  lat: number
  lon: number
  near: string
  km: number
  rating: number
  reviews: number
  breakfast: boolean
  url: string
  /** Rupees for one room and one night, cheapest first. */
  offers: { site: string; price: number }[]
}
export interface Hotels {
  hotels: Hotel[]
  /** When the prices were read from the booking sites. */
  checked: number
}
const kept = new Map<string, { at: number; job: Promise<Hotels> }>()
export function fetchHotels(dest: SceneKind, from: string, to: string): Promise<Hotels> {
  const url = '/api/hotels?' + new URLSearchParams({ dest, from, to })
  const old = kept.get(url)
  if (old && Date.now() - old.at < 600000) return old.job
  const job = fetch(url).then(async (r) => {
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(j.error || 'Hotels are not available right now.')
    return j as Hotels
  })
  job.catch(() => kept.delete(url))
  kept.set(url, { at: Date.now(), job })
  return job
}
export type HotelSort = 'rated' | 'cheap'
/** The server already puts well rated hotels first. Hotels without a price always come last. */
export const sortHotels = (list: Hotel[], by: HotelSort) =>
  by === 'rated'
    ? list
    : [...list].sort((a, b) => (a.offers[0]?.price ?? Infinity) - (b.offers[0]?.price ?? Infinity))
/** Two people share a room. */
export const roomsFor = (people: number) => Math.max(1, Math.ceil(people / 2))
/** "26.5k" for a small label on the map. */
export const shortPrice = (n: number) =>
  n >= 100000
    ? (n / 100000).toFixed(1).replace('.0', '') + ' lakh'
    : n >= 1000
      ? (n / 1000).toFixed(n < 10000 ? 1 : 0).replace('.0', '') + 'k'
      : String(n)
