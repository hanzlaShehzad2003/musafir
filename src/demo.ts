import { addDays, iso, type Fields } from './logic'
import { get, set, uid } from './store'

/** Two ready-made trips for showing the app: one still voting, one booked and paid. */
export function loadDemo() {
  const me = get().me!,
    now = Date.now(),
    today = iso(new Date())
  const group = [
    me,
    { id: 'demosara', name: 'Sara' },
    { id: 'demobilal', name: 'Bilal' },
    { id: 'demohamza', name: 'Hamza' },
  ]
  const [a, b, c, d] = group.map((m) => m.id)
  const members: Fields = Object.fromEntries(
    group.map((m, i) => ['m:' + m.id, { name: m.name, at: now + i }]),
  )
  const base = { people: 4, budget: 60000, kind: 'friends', owner: me.id }
  const cost = (title: string, amount: number, by: string, c: string, among = [a, b, d], at = 0) => ({
    title,
    amount,
    by,
    c,
    among,
    at: now + at,
  })
  const vote: Fields = {
    ...members,
    meta: {
      ...base,
      name: 'Winter break (demo)',
      dest: '',
      start: addDays(today, 24),
      end: addDays(today, 29),
    },
    'o:swat-for-the-family': { by: a, at: now },
    'o:lahore-one-bite-at-a-time': { by: b, at: now - 1 },
    'o:kund-malir-beach-camp': { by: c, at: now + 2 },
    ['v:' + b]: 'lahore-one-bite-at-a-time',
    ['v:' + c]: 'kund-malir-beach-camp',
    ['v:' + d]: 'lahore-one-bite-at-a-time',
  }
  const all = [a, b, c, d]
  const booked: Fields = {
    ...members,
    meta: {
      ...base,
      name: 'Swat snow trip (demo)',
      dest: 'swat',
      start: addDays(today, 6),
      end: addDays(today, 10),
    },
    'o:swat-for-the-family': { by: a, at: now },
    'o:kalam-and-the-forest': { by: c, at: now + 1 },
    ['v:' + a]: 'swat-for-the-family',
    ['v:' + b]: 'swat-for-the-family',
    ['v:' + c]: 'kalam-and-the-forest',
    ['v:' + d]: 'swat-for-the-family',
    chosen: 'swat-for-the-family',
    req: {
      pkg: 'swat-for-the-family',
      people: 4,
      note: 'Two rooms, please. One of us is vegetarian.',
      status: 'confirmed',
      at: now - 86400000,
      decidedAt: now - 80000000,
    },
    'x:demo1': cost('Swat for the family', 208000, a, 'Package', all),
    'x:demo2': cost('Dinner in Mingora', 9600, b, 'Food', all, 1),
    'x:demo3': cost('Ski rental', 12000, c, 'Activities', [a, c, d], 2),
    'x:demo4': cost('Snacks and chai', 3400, d, 'Food', all, 3),
    'x:demo5': cost('Taxi to the bus', 2800, b, 'Travel', all, 4),
    'p:demo1': { from: d, to: a, amount: 30000, at: now + 5 },
    'k:demo1': { t: 'Warm jacket', at: now, done: true },
    'k:demo2': { t: 'First aid kit', at: now + 1, who: b, done: true },
    'k:demo3': { t: 'Power bank', at: now + 2, who: c },
    'k:demo4': { t: 'Gloves and wool cap', at: now + 3 },
    'k:demo5': { t: 'Snacks for the road', at: now + 4, who: d },
    'k:demo6': { t: 'Original CNIC', at: now + 5 },
  }
  const trips = [vote, booked].map((fields) => ({ id: uid(20), shared: false, pending: {}, fields }))
  set((s) => ({ trips: { ...s.trips, ...Object.fromEntries(trips.map((t) => [t.id, t])) } }))
}
