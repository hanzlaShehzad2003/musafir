import { expect, test } from 'vitest'
import { destinations, itinerary, packages } from '../src/data'
import {
  addDays,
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
