import { destinations, getDest, type SceneKind } from './data'
import { addDays, iso, plural, rs, search, type Search } from './logic'

export interface Answer {
  reply: string
  packages: string[]
  search: { people?: number; budget?: number; start?: string; nights?: number }
  /** False when the built-in matcher answered instead of the AI. */
  ai?: boolean
}
export interface Message {
  role: 'user' | 'assistant'
  content: string
  answer?: Answer
}

const months = 'january february march april may june july august september october november december'.split(
  ' ',
)
const wishes: [RegExp, SceneKind[]][] = [
  [/snow|barf|برف|ski/, ['swat', 'hunza', 'skardu', 'naran']],
  [/beach|sea|samandar|samundar|coast/, ['coast']],
  [/lake|jheel/, ['skardu', 'hunza', 'naran', 'swat']],
  [/food|khana|khaana|history|culture|mosque|masjid/, ['lahore', 'istanbul']],
  [/abroad|foreign|international|flight/, ['istanbul', 'baku']],
  [/trek|hik|camp/, ['fairy', 'coast', 'neelum']],
  [/mountain|pahar|north/, ['hunza', 'skardu', 'fairy', 'swat', 'naran', 'neelum']],
]
/** Reads people, budget, nights and month out of a sentence in English or Roman Urdu. */
export function understand(text: string, today = iso(new Date())) {
  const t = text.toLowerCase().replace(/(\d),(?=\d)/g, '$1')
  const num = (re: RegExp) => {
    const m = t.match(re)
    return m ? Number(m[1]) : undefined
  }
  const people = num(
    /(\d+)\s*(?:people|persons?|friends|log|logon|dost|dosto|travell?ers|of us|members|colleagues)/,
  )
  const nights = num(/(\d+)\s*(?:nights?|raat)/) ?? num(/(\d+)\s*(?:days?|din)/)
  const lakh = t.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lac)/),
    k = t.match(/(\d+(?:\.\d+)?)\s*(?:k|hazar|hazaar|thousand)\b/),
    plain = t.match(/\b(\d{4,7})\b(?!-)/)
  const budget = lakh
    ? Number(lakh[1]) * 100000
    : k
      ? Number(k[1]) * 1000
      : plain
        ? Number(plain[1])
        : undefined
  const m = months.findIndex(
    (x) =>
      new RegExp(`\\b(${x}|${x.slice(0, 3)})\\b`).test(t) &&
      (x !== 'may' || /in may|may mein|may me/.test(t)),
  )
  let start: string | undefined
  if (m >= 0) {
    const [y, now] = today.split('-').map(Number)
    start =
      m + 1 === now ? addDays(today, 7) : `${m + 1 > now ? y : y + 1}-${String(m + 1).padStart(2, '0')}-10`
  }
  const named = destinations.filter((d) =>
    [d.id, d.name.toLowerCase(), ...(d.id === 'coast' ? ['kund malir', 'balochistan'] : [])].some((n) =>
      new RegExp(`\\b${n}\\b`).test(t),
    ),
  )
  const wish = wishes.filter(([re]) => re.test(t)).flatMap(([, d]) => d)
  const dests = named.length ? named.map((d) => d.id) : [...new Set(wish)]
  return {
    people,
    budget,
    nights: nights && nights <= 30 ? nights : undefined,
    start,
    dests,
    cheap: /cheap|sast[aie]|budget trip|low/.test(t),
  }
}
export const withDetails = (q: Search, s: Answer['search']): Search => {
  const start = s.start && s.start >= iso(new Date()) ? s.start : q.start
  const nights = s.nights ?? Math.round((Date.parse(q.end) - Date.parse(q.start)) / 86400000)
  const people = s.people ?? q.people
  return {
    ...q,
    people,
    kind: people === 1 ? 'solo' : q.kind === 'solo' ? 'friends' : q.kind,
    budget: s.budget ?? q.budget,
    start,
    end: addDays(start, nights),
  }
}
/** Answers from the package list alone, for when the AI is off or can't be reached. */
export function quickMatch(text: string, q: Search): Answer {
  const { dests, cheap, ...found } = understand(text)
  const all = search({ ...withDetails(q, found), dest: '' }, cheap ? 'price' : 'match', false)
  const picks = (dests.length ? all.filter((f) => dests.includes(f.pkg.dest)) : all).slice(0, 3)
  const best = picks[0]
  const details = [
    found.people && `for ${plural(found.people, 'person')}`,
    found.budget && `up to ${rs(found.budget)} each`,
    found.nights && plural(found.nights, 'night'),
  ].filter(Boolean)
  const notes = best && [best.offSeason, best.over && `${rs(best.over)} over budget`].filter(Boolean)
  return {
    reply: `The closest match${details.length ? ' ' + details.join(', ') : ''} is ${best.pkg.title} in ${getDest(best.pkg.dest)!.name}, ${rs(best.pkg.price)} each.${notes.length ? ' Watch out: ' + notes.join('. ') + '.' : ''}`,
    packages: picks.map((f) => f.pkg.id),
    search: found,
  }
}
/** Asks the AI. Falls back to the built-in matcher when it isn't available. */
export async function ask(messages: Message[], q: Search): Promise<Answer> {
  const last = messages[messages.length - 1].content
  try {
    if (import.meta.env.VITE_PREVIEW) throw new Error()
    const r = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: messages.slice(-9).map(({ role, content }) => ({ role, content })) }),
    })
    if (!r.ok) throw new Error()
    return { ...(await r.json()), ai: true }
  } catch {
    return quickMatch(last, q)
  }
}
