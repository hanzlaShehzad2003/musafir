// Shared trips. Each trip is one Redis hash, so every vote, expense and person is written on its own.
import { json, ready, redis, toObject } from './_db.js'

const ID = /^[a-z0-9]{20}$/
const FIELD = /^(meta|chosen|req|[mvxpk]:[a-z0-9]{1,24}|o:[a-z-]{1,60})$/
const KEEP = 60 * 60 * 24 * 180

export async function GET(request) {
  if (!ready()) return json({ error: 'Group sync is not set up' }, 501)
  const id = new URL(request.url).searchParams.get('id') || ''
  if (!ID.test(id)) return json({ error: 'Bad trip code' }, 400)
  try {
    const [flat] = await redis([['HGETALL', 'trip:' + id]])
    if (!flat?.length) return json({ error: 'No such trip' }, 404)
    const fields = Object.entries(toObject(flat)).map(([k, v]) => [k, JSON.parse(v)])
    return json({ fields: Object.fromEntries(fields) })
  } catch {
    return json({ error: 'Storage is unavailable' }, 503)
  }
}

export async function POST(request) {
  if (!ready()) return json({ error: 'Group sync is not set up' }, 501)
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
