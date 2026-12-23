import { expect, test } from 'vitest'
import { guides, project } from '../src/guide'
import { destinations, itinerary, packages } from '../src/data'
import {
  addDays,
  daysUntil,
  spending,
  applyPatch,
  balances,
  fit,
  nightsBetween,
  search,
  settle,
  split,
  tally,
  view,
  type Search,
} from '../src/logic'

const s: Search = {
  dest: '',
  start: '2027-01-06',
  end: '2027-01-11',
  people: 4,
  budget: 60000,
  kind: 'friends',
}
const trip = (fields: any) =>
  view({
    id: 't',
    shared: false,
    pending: {},
    fields: {
      meta: {},
      'm:a': { name: 'A', at: 1 },
      'm:b': { name: 'B', at: 2 },
      'm:c': { name: 'C', at: 3 },
      ...fields,
    },
  })

test('dates cross months and years', () => {
  expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
  expect(nightsBetween('2027-02-27', '2027-03-02')).toBe(3)
})
test('every package has a full plan and a unique id', () => {
  expect(new Set(packages.map((p) => p.id)).size).toBe(packages.length)
  for (const p of packages) expect(itinerary(p)).toHaveLength(p.nights + 1)
  for (const d of destinations) expect(packages.filter((p) => p.dest === d.id).length).toBeGreaterThan(1)
})
test('search respects destination, budget, dates and season', () => {
  expect(search({ ...s, dest: 'swat' }, 'price', false).map((f) => f.pkg.price)).toEqual([
    24500, 39800, 52000,
  ])
  for (const f of search(s, 'match', true)) {
    expect(f.pkg.price).toBeLessThanOrEqual(60000)
    expect(f.pkg.nights).toBeLessThanOrEqual(5)
    expect(f.offSeason).toBe('')
  }
  const hunza = fit(packages.find((p) => p.title === 'Hunza the slow way')!, s)
  expect(hunza).toMatchObject({ over: 18500, extraNights: 1, total: 314000 })
  expect(hunza.offSeason).not.toBe('')
})
test('shares add up to the full amount', () => {
  expect(split(100, ['a', 'b', 'c'])).toEqual({ a: 34, b: 33, c: 33 })
})
test('balances and settling end at zero', () => {
  const v = trip({
    'x:1': { title: 'Van', amount: 1000, by: 'a', among: ['a', 'b', 'c'], at: 1 },
    'x:2': { title: 'Tea', amount: 301, by: 'b', among: ['b', 'c'], at: 2 },
  })
  const b = balances(v)
  expect(Object.values(b).reduce((x, y) => x + y, 0)).toBe(0)
  const pays = settle(b)
  const after = balances({ ...v, payments: pays.map((p, i) => ({ ...p, id: String(i), at: 0 })) })
  expect(Object.values(after).every((n) => n === 0)).toBe(true)
})
test('votes: ties show both leaders, votes for removed options do not count', () => {
  const o = { 'o:x': { by: 'a', at: 1 }, 'o:y': { by: 'b', at: 2 } }
  expect(tally(trip({ ...o, 'v:a': 'x', 'v:b': 'y' })).leaders).toEqual(['x', 'y'])
  expect(tally(trip({ 'o:x': o['o:x'], 'v:a': 'x', 'v:b': 'gone' }))).toMatchObject({
    cast: 1,
    leaders: ['x'],
  })
})
test('patches add and remove', () =>
  expect(applyPatch({ a: 1, b: 2 }, { a: null, c: 3 })).toEqual({ b: 2, c: 3 }))

test('match score is out of 100 and drops when a package does not fit', () => {
  for (const p of packages) {
    const f = fit(p, s)
    expect(f.score).toBeGreaterThanOrEqual(0)
    expect(f.score).toBeLessThanOrEqual(100)
  }
  const swat = packages.find((p) => p.title === 'Swat for the family')!
  expect(fit(swat, s).score).toBeGreaterThan(fit(swat, { ...s, budget: 30000 }).score)
  expect(fit(swat, s).score).toBeGreaterThan(fit(swat, { ...s, people: 20 }).score)
})
test('countdown', () => expect(daysUntil('2027-01-02', '2026-12-30')).toBe(3))
test('spending adds up by category, biggest first', () => {
  const v = trip({
    'x:1': { title: 'Tea', amount: 100, by: 'a', c: 'Food', among: ['a'], at: 1 },
    'x:2': { title: 'Van', amount: 900, by: 'a', c: 'Travel', among: ['a'], at: 2 },
    'x:3': { title: 'Old cost', amount: 50, by: 'a', among: ['a'], at: 3 },
    'x:4': { title: 'Dinner', amount: 400, by: 'b', c: 'Food', among: ['a'], at: 4 },
  })
  expect(spending(v)).toEqual([
    { name: 'Travel', amount: 900 },
    { name: 'Food', amount: 500 },
    { name: 'Other', amount: 50 },
  ])
})
test('every destination has a route, a weather stop and a packing list', () => {
  for (const d of destinations) {
    const g = guides[d.id]
    expect(g.stops[g.weather]).toBeDefined()
    expect(g.pack.length).toBeGreaterThan(4)
    const pins = project(g.stops, 360, 230, 34)
    pins.forEach((a, i) =>
      pins.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(24)),
    )
    for (const q of project(g.stops, 360, 230, 34)) {
      expect(q.x).toBeGreaterThanOrEqual(16)
      expect(q.x).toBeLessThanOrEqual(344)
      expect(q.y).toBeGreaterThanOrEqual(16)
      expect(q.y).toBeLessThanOrEqual(214)
    }
  }
})
