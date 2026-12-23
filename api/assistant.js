// The AI trip assistant. Works with any service that speaks the OpenAI chat format; Groq is the default.
// Settings: AI_API_KEY (needed), AI_BASE_URL and AI_MODEL (optional).
import catalog from './_catalog.js'
import { json, ready, redis } from './_db.js'

const ids = new Set(catalog.packages.map((p) => p.id))
const instructions = (
  today,
) => `You are the trip assistant inside Musafir, an app for planning group trips from Pakistan. Today is ${today}.
Help people choose a trip, and answer questions about travel to the destinations below.
Answer with one JSON object and nothing else:
{"reply": string, "packages": string[], "search": {"people"?: number, "budget"?: number, "start"?: "YYYY-MM-DD", "nights"?: number}}
Rules:
- Write "reply" in the language and script the person uses (English, Urdu or Roman Urdu), in at most 80 words of plain text without markdown.
- "packages" holds up to 3 ids copied exactly from the list. Use [] when none is relevant. Never invent a package, price, agency or id.
- Give prices only from the list. All packages are samples for a student project, so do not promise availability.
- Fill "search" only with details the person gave. "budget" is rupees per person.
- Warn when a place is out of season. Road and weather conditions change, so tell people to check before leaving.
- For anything unrelated to travel, say briefly that you only help with trips.
Destinations and packages: ${JSON.stringify(catalog)}`

export async function POST(request) {
  const key = process.env.AI_API_KEY
  if (!key) return json({ error: 'The AI assistant is not switched on' }, 501)
  const text = await request.text()
  if (text.length > 12000) return json({ error: 'That message is too long.' }, 413)
  let messages
  try {
    messages = JSON.parse(text).messages
  } catch {
    messages = null
  }
  const ok = (m) =>
    ['user', 'assistant'].includes(m?.role) &&
    typeof m.content === 'string' &&
    m.content &&
    m.content.length <= 1500
  if (!Array.isArray(messages) || !messages.length || messages.length > 12 || !messages.every(ok))
    return json({ error: 'Bad request' }, 400)
  try {
    if (ready()) {
      const who = 'ask:' + (request.headers.get('x-real-ip') || 'local')
      const [count] = await redis([
        ['INCR', who],
        ['EXPIRE', who, 3600, 'NX'],
      ])
      if (count > 20) return json({ error: 'That’s a lot of questions. Try again in an hour.' }, 429)
    }
    const base = process.env.AI_BASE_URL || 'https://api.groq.com/openai/v1'
    const r = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.AI_MODEL || 'openai/gpt-oss-120b',
        messages: [
          { role: 'system', content: instructions(new Date().toISOString().slice(0, 10)) },
          ...messages.map(({ role, content }) => ({ role, content })),
        ],
        response_format: { type: 'json_object' },
        max_completion_tokens: 1200,
      }),
      signal: AbortSignal.timeout(20000),
    })
    if (r.status === 429) return json({ error: 'The assistant is busy. Try again in a minute.' }, 429)
    if (!r.ok) throw new Error('ai ' + r.status)
    return json(clean(JSON.parse((await r.json()).choices[0].message.content)))
  } catch (e) {
    console.error('assistant', e.message)
    return json({ error: 'The assistant couldn’t answer. Try again.' }, 503)
  }
}
/** Lets through only real packages and sensible numbers, whatever the model wrote. */
export function clean(x) {
  if (typeof x?.reply !== 'string' || !x.reply.trim()) throw new Error('no reply')
  const whole = (n, min, max) => (Number.isInteger(n) && n >= min && n <= max ? n : undefined)
  const s = x.search && typeof x.search === 'object' ? x.search : {}
  return {
    reply: x.reply.slice(0, 1200),
    packages: (Array.isArray(x.packages) ? [...new Set(x.packages)] : [])
      .filter((id) => ids.has(id))
      .slice(0, 3),
    search: {
      people: whole(s.people, 1, 30),
      budget: whole(s.budget, 5000, 1000000),
      nights: whole(s.nights, 1, 30),
      start: /^\d{4}-\d\d-\d\d$/.test(s.start) && !isNaN(Date.parse(s.start)) ? s.start : undefined,
    },
  }
}
