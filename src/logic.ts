import { getDest, packages, type Package } from './data'

export type Kind = 'solo' | 'family' | 'friends' | 'colleagues'
export interface Search {
  dest: string
  start: string
  end: string
  people: number
  budget: number
  kind: Kind
}
export interface Meta extends Search {
  name: string
  owner: string
}
export interface Member {
  id: string
  name: string
}
export interface Expense {
  id: string
  title: string
  amount: number
  by: string
  among: string[]
  at: number
  c?: string
}
export interface Payment {
  id: string
  from: string
  to: string
  amount: number
  at: number
}
export interface Request {
  pkg: string
  people: number
  note: string
  status: 'sent' | 'confirmed' | 'declined'
  at: number
  decidedAt?: number
}
/** A trip is a flat map, so two phones can change different things at the same moment without overwriting each other. */
export type Fields = Record<string, any>
export interface Trip {
  id: string
  shared: boolean
  fields: Fields
  pending: Fields
  as?: string
}

const DAY = 86400000
export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const addDays = (s: string, n: number) => {
  const [y, m, d] = s.split('-').map(Number)
  return iso(new Date(y, m - 1, d + n))
}
/** Whole days from today. Negative once the day has passed. */
export const daysUntil = (s: string, today = iso(new Date())) => nightsBetween(today, s)
export const nightsBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY)
export const fmtDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
export const rs = (n: number) => 'Rs ' + Math.round(n).toLocaleString('en-US')
export const plural = (n: number, w: string) => `${n} ${n === 1 ? w : w === 'person' ? 'people' : w + 's'}`

export interface Fit {
  pkg: Package
  total: number
  over: number
  extraNights: number
  tooMany: boolean
  offSeason: string
  score: number
  parts: Record<'budget' | 'dates' | 'season' | 'group' | 'rating', number>
}
export function fit(pkg: Package, s: Search): Fit {
  const d = getDest(pkg.dest)!
  const over = Math.max(0, pkg.price - s.budget)
  const extraNights = Math.max(0, pkg.nights - nightsBetween(s.start, s.end))
  const tooMany = s.people > pkg.maxGroup
  const offSeason = d.months.includes(Number(s.start.slice(5, 7)) - 1) ? '' : d.off
  const parts = {
    budget: over ? Math.max(0, 35 - (over / s.budget) * 70) : 35,
    dates: Math.max(0, 25 - extraNights * 8),
    season: offSeason ? 0 : 20,
    group: tooMany ? 0 : 10,
    rating: Math.max(0, ((pkg.rating - 3.5) / 1.5) * 10),
  }
  const score = Object.values(parts).reduce((a, b) => a + b, 0)
  return { pkg, total: pkg.price * s.people, over, extraNights, tooMany, offSeason, score, parts }
}
export type Sort = 'match' | 'price' | 'rating'
export function search(s: Search, sort: Sort, onlyFits: boolean): Fit[] {
  return packages
    .filter((p) => !s.dest || p.dest === s.dest)
    .map((p) => fit(p, s))
    .filter((f) => !onlyFits || (!f.over && !f.extraNights && !f.tooMany && !f.offSeason))
    .sort((a, b) =>
      sort === 'price'
        ? a.pkg.price - b.pkg.price
        : sort === 'rating'
          ? b.pkg.rating - a.pkg.rating || b.pkg.ratings - a.pkg.ratings
          : b.score - a.score,
    )
}

const list = <T>(f: Fields, prefix: string): T[] =>
  Object.keys(f)
    .filter((k) => k.startsWith(prefix))
    .map((k) => ({ id: k.slice(prefix.length), ...f[k] }))

export function view(t: Trip) {
  const f = t.fields
  const meta = f.meta as Meta
  const members = list<Member & { at: number }>(f, 'm:').sort((a, b) => a.at - b.at)
  const options = list<{ id: string; by: string; at: number }>(f, 'o:').sort((a, b) => a.at - b.at)
  const votes: Record<string, string> = {}
  for (const m of members) {
    const v = f['v:' + m.id]
    if (v && f['o:' + v]) votes[m.id] = v
  }
  const expenses = list<Expense>(f, 'x:').sort((a, b) => b.at - a.at)
  const payments = list<Payment>(f, 'p:').sort((a, b) => b.at - a.at)
  return {
    meta,
    members,
    options,
    votes,
    expenses,
    payments,
    chosen: f.chosen as string | undefined,
    request: f.req as Request | undefined,
  }
}
export type View = ReturnType<typeof view>

export function tally(v: View) {
  const count: Record<string, number> = {}
  for (const o of v.options) count[o.id] = 0
  for (const p of Object.values(v.votes)) count[p]++
  const top = Math.max(0, ...Object.values(count))
  return {
    count,
    leaders: top ? v.options.filter((o) => count[o.id] === top).map((o) => o.id) : [],
    cast: Object.keys(v.votes).length,
  }
}

export interface PackItem {
  id: string
  t: string
  at: number
  done?: boolean
  who?: string
}
export const packing = (t: Trip) => list<PackItem>(t.fields, 'k:').sort((a, b) => a.at - b.at)

export const categories = ['Travel', 'Food', 'Activities', 'Package', 'Other']
/** Total spent in each category, biggest first. */
export function spending(v: Pick<View, 'expenses'>) {
  const sums: Record<string, number> = {}
  for (const e of v.expenses) sums[e.c ?? 'Other'] = (sums[e.c ?? 'Other'] ?? 0) + e.amount
  return Object.entries(sums)
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount)
}

/** Split whole rupees so the shares always add up to the full amount. */
export function split(amount: number, among: string[]): Record<string, number> {
  const base = Math.floor(amount / among.length)
  let left = amount - base * among.length
  return Object.fromEntries(among.map((id) => [id, base + (left-- > 0 ? 1 : 0)]))
}
export function balances(v: Pick<View, 'members' | 'expenses' | 'payments'>): Record<string, number> {
  const b: Record<string, number> = Object.fromEntries(v.members.map((m) => [m.id, 0]))
  const add = (id: string, n: number) => {
    b[id] = (b[id] ?? 0) + n
  }
  for (const e of v.expenses) {
    add(e.by, e.amount)
    for (const [id, n] of Object.entries(split(e.amount, e.among))) add(id, -n)
  }
  for (const p of v.payments) {
    add(p.from, p.amount)
    add(p.to, -p.amount)
  }
  return b
}
export function settle(b: Record<string, number>) {
  const owes = Object.entries(b)
    .filter(([, n]) => n < 0)
    .map(([id, n]) => ({ id, n: -n }))
    .sort((a, c) => c.n - a.n)
  const gets = Object.entries(b)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => ({ id, n }))
    .sort((a, c) => c.n - a.n)
  const out: { from: string; to: string; amount: number }[] = []
  for (let i = 0, j = 0; i < owes.length && j < gets.length; ) {
    const amount = Math.min(owes[i].n, gets[j].n)
    out.push({ from: owes[i].id, to: gets[j].id, amount })
    if (!(owes[i].n -= amount)) i++
    if (!(gets[j].n -= amount)) j++
  }
  return out
}
export function applyPatch(f: Fields, patch: Fields): Fields {
  const out = { ...f }
  for (const [k, v] of Object.entries(patch))
    if (v === null) delete out[k]
    else out[k] = v
  return out
}
