import { useSyncExternalStore } from 'react'
import { addDays, applyPatch, iso, type Fields, type Meta, type Search, type Trip } from './logic'

interface State {
  me: { id: string; name: string } | null
  /** Set when logged in. `expired` means the server wants the password again. */
  account: { email: string; expired?: boolean } | null
  search: Search
  trips: Record<string, Trip>
  compare: string[]
  saved: string[]
  theme: 'auto' | 'light' | 'dark'
}
const KEY = 'musafir:1'
const today = () => iso(new Date())
export const defaultSearch = (): Search => ({
  dest: '',
  start: addDays(today(), 14),
  end: addDays(today(), 19),
  people: 4,
  budget: 60000,
  kind: 'friends',
})
const fresh = (): State => ({
  me: null,
  account: null,
  search: defaultSearch(),
  trips: {},
  compare: [],
  saved: [],
  theme: 'auto',
})

function load(): State {
  try {
    const s = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') } as State
    // Saved data can be damaged or come from an older version. Keep what is usable.
    s.search = { ...defaultSearch(), ...s.search }
    s.trips = Object.fromEntries(
      Object.entries(s.trips ?? {}).filter(([, t]) => t?.fields?.meta?.name && t.fields.meta.start),
    )
    s.compare ??= []
    s.saved ??= []
    if (s.search.start < today())
      s.search = { ...s.search, start: defaultSearch().start, end: defaultSearch().end }
    return s
  } catch {
    return fresh()
  }
}
let state = load()
const subs = new Set<() => void>()
export function set(fn: (s: State) => Partial<State>) {
  state = { ...state, ...fn(state) }
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* private mode: keep working in memory */
  }
  subs.forEach((f) => f())
}
window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    state = load()
    subs.forEach((f) => f())
  }
})
export const get = () => state
export const onChange = (f: () => void) => void subs.add(f)
export const useStore = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => state,
  )
export const reset = () => set(fresh)

export function uid(n = 8) {
  const a = 'abcdefghijkmnpqrstuvwxyz23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => a[x % 32]).join('')
}
const setTrip = (id: string, fn: (t: Trip) => Trip) =>
  set((s) => (s.trips[id] ? { trips: { ...s.trips, [id]: fn(s.trips[id]) } } : {}))

export function createTrip(meta: Omit<Meta, 'owner'>): string {
  const id = uid(20),
    me = state.me!
  set((s) => ({
    trips: {
      ...s.trips,
      [id]: {
        id,
        shared: false,
        pending: {},
        fields: { meta: { ...meta, owner: me.id }, ['m:' + me.id]: { name: me.name, at: Date.now() } },
      },
    },
  }))
  return id
}
export const removeTrip = (id: string) =>
  set((s) => {
    const trips = { ...s.trips }
    delete trips[id]
    return { trips }
  })

/** Change a trip here at once, then send the change to the group. Unsent changes wait in `pending`. */
export function patch(id: string, p: Fields) {
  setTrip(id, (t) => ({
    ...t,
    fields: applyPatch(t.fields, p),
    pending: t.shared ? { ...t.pending, ...p } : t.pending,
  }))
  if (state.trips[id]?.shared) void flush(id)
}

const post = (id: string, p: Fields) =>
  fetch('/api/trip', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id, patch: p }),
  })
const busy = new Set<string>()
export async function flush(id: string): Promise<boolean> {
  const sent = state.trips[id]?.pending
  if (!sent || !Object.keys(sent).length) return true
  if (busy.has(id)) return false
  busy.add(id)
  try {
    if (!(await post(id, sent)).ok) return false
    setTrip(id, (t) => ({
      ...t,
      pending: Object.fromEntries(Object.entries(t.pending).filter(([k, v]) => sent[k] !== v)),
    }))
    return true
  } catch {
    return false
  } finally {
    busy.delete(id)
  }
}
/** Returns false when the group could not be reached. */
export async function pull(id: string): Promise<boolean> {
  if (!(await flush(id))) return false
  try {
    const r = await fetch('/api/trip?id=' + id, { cache: 'no-store' })
    if (!r.ok) return false
    const { fields } = await r.json()
    // A change made while this request was in the air wins until it has been sent.
    if (busy.has(id)) return true
    setTrip(id, (t) => {
      const next = applyPatch(fields, t.pending)
      return JSON.stringify(next) === JSON.stringify(t.fields) ? t : { ...t, fields: next }
    })
    return true
  } catch {
    return false
  }
}
export type ShareResult = 'ok' | 'not-set-up' | 'offline'
export async function share(id: string): Promise<ShareResult> {
  if (import.meta.env.VITE_PREVIEW) return 'not-set-up' // single-file preview build has no API
  try {
    const sent = state.trips[id].fields,
      r = await post(id, sent)
    if (r.ok) {
      // Anything changed while the trip was going online still has to be sent.
      setTrip(id, (t) => ({
        ...t,
        shared: true,
        pending: Object.fromEntries(
          [...new Set([...Object.keys(sent), ...Object.keys(t.fields)])]
            .filter((k) => sent[k] !== t.fields[k])
            .map((k) => [k, t.fields[k] ?? null]),
        ),
      }))
      return 'ok'
    }
    return r.status === 501 || r.status === 404 || r.status === 405 ? 'not-set-up' : 'offline'
  } catch {
    return 'offline'
  }
}
export async function peek(id: string): Promise<Fields | null> {
  const r = await fetch('/api/trip?id=' + encodeURIComponent(id), { cache: 'no-store' })
  if (r.status === 404 || r.status === 400) return null
  if (!r.ok) throw new Error('unreachable')
  return (await r.json()).fields
}
/** Join as someone already on the list, or as a new person. */
export function join(id: string, fields: Fields, member: { id: string; name: string }, isNew: boolean) {
  set((s) => ({ trips: { ...s.trips, [id]: { id, shared: true, fields, pending: {}, as: member.id } } }))
  if (isNew) patch(id, { ['m:' + member.id]: { name: member.name, at: Date.now() } })
}
export const whoAmI = (t: Trip) => t.as ?? state.me?.id ?? ''
