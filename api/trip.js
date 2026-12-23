// Shared trips. Each trip is one Redis hash, so every vote, expense and person is written on its own.
// Works with the Upstash Redis integration from the Vercel Marketplace (either set of variable names).
const env = () => ({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
})
const ID = /^[a-z0-9]{20}$/
const FIELD = /^(meta|chosen|req|[mvxpk]:[a-z0-9]{1,24}|o:[a-z-]{1,60})$/
const KEEP = 60 * 60 * 24 * 180
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

async function redis(commands) {
  const { url, token } = env()
  const r = await fetch(url + '/pipeline', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + token },
    body: JSON.stringify(commands),
  })
  if (!r.ok) throw new Error('redis ' + r.status)
  return (await r.json()).map((x) => {
    if (x.error) throw new Error(x.error)
    return x.result
  })
}

export async function GET(request) {
  if (!env().url) return json({ error: 'Group sync is not set up' }, 501)
  const id = new URL(request.url).searchParams.get('id') || ''
  if (!ID.test(id)) return json({ error: 'Bad trip code' }, 400)
  try {
    const [flat] = await redis([['HGETALL', 'trip:' + id]])
    if (!flat?.length) return json({ error: 'No such trip' }, 404)
    const fields = {}
    for (let i = 0; i < flat.length; i += 2) fields[flat[i]] = JSON.parse(flat[i + 1])
    return json({ fields })
  } catch {
    return json({ error: 'Storage is unavailable' }, 503)
  }
}

export async function POST(request) {
  if (!env().url) return json({ error: 'Group sync is not set up' }, 501)
  const text = await request.text()
  if (text.length > 60000) return json({ error: 'Too large' }, 413)
  let body
  try {
    body = JSON.parse(text)
  } catch {
    return json({ error: 'Bad request' }, 400)
  }
  const { id, patch } = body || {}
  const entries = patch && typeof patch === 'object' ? Object.entries(patch) : []
  if (!ID.test(id || '') || !entries.length || entries.length > 300)
    return json({ error: 'Bad request' }, 400)
  if (entries.some(([k, v]) => !FIELD.test(k) || JSON.stringify(v).length > 4000))
    return json({ error: 'Bad field' }, 400)
  const key = 'trip:' + id
  const put = entries.filter(([, v]) => v !== null).flatMap(([k, v]) => [k, JSON.stringify(v)])
  const del = entries.filter(([, v]) => v === null).map(([k]) => k)
  try {
    const [size] = await redis([['HLEN', key]])
    if (size + put.length / 2 > 1000) return json({ error: 'This trip is full' }, 409)
    await redis([
      ...(put.length ? [['HSET', key, ...put]] : []),
      ...(del.length ? [['HDEL', key, ...del]] : []),
      ['EXPIRE', key, KEEP],
    ])
    return json({ ok: true })
  } catch {
    return json({ error: 'Storage is unavailable' }, 503)
  }
}
