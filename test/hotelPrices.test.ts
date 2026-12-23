import { afterEach, expect, test, vi } from 'vitest'
// @ts-ignore plain JavaScript modules
import { choose, GET, offers } from '../api/hotels.js'
import { roadAdvice } from '../src/guide'
import { roomsFor, shortPrice, sortHotels, type Hotel } from '../src/hotelPrices'
import { addDays, iso } from '../src/logic'

const hotel = (
  key: string,
  name: string,
  rating: number,
  count: number,
  latitude = 36.32,
  longitude = 74.67,
) => ({
  key,
  name,
  url: 'https://www.tripadvisor.com/' + key,
  review_summary: { rating, count },
  geo: { latitude, longitude },
  merchandising_labels: ['Breakfast included'],
})
const from = addDays(iso(new Date()), 14)
const call = (q: string) => GET(new Request('https://app.test/api/hotels?' + q)) as Promise<Response>
afterEach(() => void vi.unstubAllGlobals())
/** Stands in for the three outside services. */
const net = (rates: (key: string) => unknown) =>
  vi.stubGlobal('fetch', async (url: string) => {
    const u = new URL(url)
    if (u.host === 'open.er-api.com') return Response.json({ rates: { PKR: 280 } })
    if (u.pathname.endsWith('/list'))
      return Response.json({
        error: null,
        result: { list: [hotel('g1-d1', 'Serena', 4.7, 90), hotel('g1-d2', 'Small Inn', 4, 3)] },
      })
    return Response.json(rates(u.searchParams.get('hotel_key')!))
  })

test('hotels far away, repeated or without a place are left out', () => {
  const got = choose(
    [
      hotel('g1-d1', 'One Review Lodge', 5, 1),
      hotel('g1-d2', 'Serena', 4.7, 500),
      hotel('g1-d3', 'serena', 0, 0),
      hotel('g1-d4', 'Wrong Pin', 5, 80, 30.3, 69.3),
      { ...hotel('g1-d5', 'No Pin', 5, 80), geo: null },
    ],
    'hunza',
  )
  expect(got.map((h: Hotel) => h.name)).toEqual(['Serena', 'One Review Lodge'])
  expect(got[0]).toMatchObject({ near: 'Karimabad', breakfast: true })
})
test('prices become rupees, cheapest site first', () => {
  const rates = [
    { name: 'Booking.com', rate: 104 },
    { name: 'Vio.com', rate: 97 },
    { name: 'Broken', rate: 0 },
  ]
  expect(offers(rates, 280)).toEqual([
    { site: 'Vio.com', price: 27160 },
    { site: 'Booking.com', price: 29120 },
  ])
  expect(offers(null, 280)).toEqual([])
})
test('the API joins hotels with prices and may be cached', async () => {
  net((key) =>
    key === 'g1-d1'
      ? { error: null, result: { rates: [] } }
      : { error: null, result: { rates: [{ name: 'Agoda.com', rate: 50 }] } },
  )
  const r = await call(`dest=hunza&from=${from}&to=${addDays(from, 3)}`)
  expect(r.status).toBe(200)
  expect(r.headers.get('cache-control')).toContain('s-maxage=1800')
  const { hotels } = await r.json()
  // The better rated hotel has no price, so it moves below the one that does.
  expect(hotels.map((h: Hotel) => [h.name, h.offers[0]?.price])).toEqual([
    ['Small Inn', 14000],
    ['Serena', undefined],
  ])
})
test('when no price can be read the API says so instead of guessing', async () => {
  net(() => ({ error: { message: 'busy' }, result: null }))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const r = await call(`dest=hunza&from=${from}&to=${addDays(from, 1)}`)
  expect(r.status).toBe(503)
  expect(r.headers.get('cache-control')).toBe('no-store')
})
test('bad places and dates are refused', async () => {
  for (const q of [
    '',
    `dest=mars&from=${from}&to=${addDays(from, 1)}`,
    `dest=constructor&from=${from}&to=${addDays(from, 1)}`,
    `dest=hunza&from=${from}&to=${from}`,
    `dest=hunza&from=${from}&to=${addDays(from, 60)}`,
    'dest=hunza&from=2020-01-01&to=2020-01-02',
    'dest=hunza&from=x&to=y',
  ])
    expect((await call(q)).status).toBe(400)
})
test('sorting, rooms and map labels', () => {
  const h = (id: string, price?: number) =>
    ({ id, offers: price ? [{ site: 'a', price }] : [] }) as unknown as Hotel
  expect(sortHotels([h('a', 900), h('b'), h('c', 500)], 'cheap').map((x) => x.id)).toEqual(['c', 'a', 'b'])
  expect([1, 2, 3, 8].map(roomsFor)).toEqual([1, 1, 2, 4])
  expect([850, 8900, 26540, 126000].map(shortPrice)).toEqual(['850', '8.9k', '27k', '1.3 lakh'])
})
test('road warnings name the stops', () => {
  const at = (name: string, temp: number, code = 0, wind = 5, snow = 0) => ({ name, temp, code, wind, snow })
  expect(roadAdvice([at('Mingora', 9), at('Kalam', 2)])).toEqual([])
  expect(roadAdvice([at('Chilas', -1), at('Naran', -4, 73), at('Babusar Top', -12, 0, 60, 90)])).toEqual([
    'Snow at Naran and Babusar Top. The road may be closed or need chains.',
    'Strong wind at Babusar Top.',
    'Freezing at Chilas. Watch for ice on the road.',
  ])
})
