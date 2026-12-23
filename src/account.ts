import type { Trip } from './logic'
import { get, onChange, peek, reset, set } from './store'

/** What was last saved to the account, key by key. Comparing with it shows which side changed. */
const LAST = 'musafir:synced'
type Values = Record<string, string>
const readLast = (): Values => {
  try {
    return JSON.parse(localStorage.getItem(LAST) || '{}')
  } catch {
    return {}
  }
}
const writeLast = (v: Values) => {
  try {
    localStorage.setItem(LAST, JSON.stringify(v))
  } catch {
    /* private mode */
  }
}
/** A shared trip already lives online, so the account only remembers that this person is in it. */
const packTrip = ({ id, shared, as, fields }: Trip) =>
  JSON.stringify(shared ? { id, shared, as } : { id, shared, as, fields })
const mine = (): Values => {
  const { trips, saved, theme } = get()
  return {
    ...Object.fromEntries(Object.values(trips).map((t) => ['t:' + t.id, packTrip(t)])),
    saved: JSON.stringify(saved),
    theme: JSON.stringify(theme),
  }
}

interface User {
  id: string
  name: string
  email: string
}
async function call(body: Record<string, unknown>): Promise<{ user?: User; error?: string; status: number }> {
  if (import.meta.env.VITE_PREVIEW) return { status: 501, error: off }
  try {
    const r = await fetch('/api/account', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    const reply = await r.json().catch(() => ({}))
    if (r.ok) return { ...reply, status: r.status }
    return {
      status: r.status,
      error: r.status === 501 || r.status === 404 ? off : reply.error || 'Something went wrong. Try again.',
    }
  } catch {
    return { status: 0, error: 'You’re offline. Check your connection, then try again.' }
  }
}
const off = 'Accounts aren’t switched on for this copy of the app yet. You can continue as a guest.'

/** Every function below returns a message to show, or an empty string when it worked. */
async function enter(body: Record<string, unknown>): Promise<string> {
  const { user, error } = await call(body)
  if (!user) return error || 'Something went wrong. Try again.'
  const before = get().me?.id
  const old = get().account
  if (old?.email !== user.email) writeLast({})
  // Someone else logging in on this phone must not receive the last person's trips.
  if (old && old.email !== user.email) reset()
  set((s) => ({
    me: { id: user.id, name: user.name },
    account: { email: user.email },
    // Trips made as a guest come along. They remember who this person was in them.
    trips: Object.fromEntries(
      Object.entries(s.trips).map(([k, t]) => [
        k,
        t.as || !before || before === user.id ? t : { ...t, as: before },
      ]),
    ),
  }))
  await sync()
  return ''
}
export const signUp = (name: string, email: string, password: string) =>
  enter({ action: 'signup', name, email, password })
export const logIn = (email: string, password: string) => enter({ action: 'login', email, password })

const forget = () => {
  reset()
  writeLast({})
}
export async function logOut(): Promise<string> {
  // Save first, because logging out clears this phone.
  if (!get().account?.expired && !(await sync())) return 'Couldn’t save your trips. Connect, then log out.'
  const { error, status } = await call({ action: 'logout' })
  if (error && status !== 401) return error
  forget()
  return ''
}
export async function rename(name: string): Promise<string> {
  if (get().account) {
    const { error } = await call({ action: 'profile', name })
    if (error) return error
  }
  set((s) => ({ me: { ...s.me!, name } }))
  return ''
}
export const changePassword = async (password: string, next: string) =>
  (await call({ action: 'password', password, next })).error ?? ''
export async function deleteAccount(password: string): Promise<string> {
  const { error } = await call({ action: 'delete', password })
  if (error) return error
  forget()
  return ''
}

let running: Promise<boolean> | null = null
/** Brings this phone and the account to the same state. False when the server could not be reached. */
export async function sync(): Promise<boolean> {
  while (running) await running
  running = run()
  try {
    return await running
  } finally {
    running = null
  }
}
async function run(): Promise<boolean> {
  const { account, me } = get()
  if (!account || account.expired) return false
  try {
    const r = await fetch('/api/account', { cache: 'no-store' })
    if (r.status === 401) {
      set(() => ({ account: { ...account, expired: true } }))
      return false
    }
    if (!r.ok) return false
    const { user, data } = (await r.json()) as { user: User; data: Values }
    if (user.id !== me?.id) {
      set(() => ({ account: { ...account, expired: true } }))
      return false
    }
    // Shared trips this phone has not seen yet are fetched from the group first.
    const fetched: Record<string, Trip> = {}
    for (const [k, v] of Object.entries(data)) {
      if (!k.startsWith('t:') || get().trips[k.slice(2)] || readLast()[k]) continue
      const t = JSON.parse(v) as Trip
      if (t.shared) {
        const fields = await peek(t.id)
        if (fields?.meta) fetched[t.id] = { ...t, fields, pending: {} }
      } else fetched[t.id] = { ...t, pending: {} }
    }
    if (get().me?.id !== user.id) return false
    const last = readLast(),
      here = mine(),
      trips = { ...get().trips },
      change: Partial<ReturnType<typeof get>> = {}
    for (const k of new Set([...Object.keys(data), ...Object.keys(last)])) {
      // Changed on this phone since the last save: this phone wins and is sent below.
      const first = !(k in last)
      if (here[k] !== last[k] && !(first && !k.startsWith('t:') && k in data)) continue
      if (data[k] === here[k]) {
        last[k] = data[k]
        continue
      }
      if (k.startsWith('t:')) {
        const id = k.slice(2)
        if (!(k in data)) delete trips[id]
        else {
          const t = JSON.parse(data[k]) as Trip
          const next = trips[id] ? { ...trips[id], ...t } : fetched[id]
          if (!next) continue
          trips[id] = next
        }
      } else if (k in data) (change as any)[k] = JSON.parse(data[k])
      if (k in data) last[k] = data[k]
      else delete last[k]
    }
    set(() => ({ ...change, trips, me: { id: user.id, name: user.name } }))
    writeLast(last)

    const now = mine(),
      send: Record<string, string | null> = {}
    for (const k of new Set([...Object.keys(now), ...Object.keys(last)]))
      if (now[k] !== last[k]) send[k] = now[k] ?? null
    if (!Object.keys(send).length) return true
    const { error } = await call({ action: 'save', data: send })
    if (error) return false
    for (const [k, v] of Object.entries(send))
      if (v === null) delete last[k]
      else last[k] = v
    writeLast(last)
    return true
  } catch {
    return false
  }
}

/** Saves a moment after each change, and catches up when the app is opened or comes back online. */
export function keepSynced() {
  let timer = 0
  onChange(() => {
    if (!get().account || get().account?.expired) return
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      const last = readLast(),
        now = mine()
      const keys = new Set([...Object.keys(now), ...Object.keys(last)])
      if ([...keys].some((k) => now[k] !== last[k])) void sync()
    }, 1200)
  })
  const wake = () => {
    if (document.visibilityState === 'visible' && get().account) void sync()
  }
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('online', wake)
  wake()
}
