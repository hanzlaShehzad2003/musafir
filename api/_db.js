// Shared by the API functions. Talks to Redis over HTTPS (Upstash, from the Vercel Marketplace).
// On your own computer `npm run dev` uses the small file database in scripts/local-db.mjs instead.
const env = () => ({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
})
export const ready = () => !!(env().url || globalThis.musafirLocalDb)
export const json = (body, status = 200, headers = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } })

/** Runs a list of Redis commands and returns their results in order. */
export async function redis(commands) {
  if (!env().url) return commands.map(globalThis.musafirLocalDb)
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
/** HGETALL answers with [key, value, key, value]. */
export const toObject = (flat) => {
  const o = {}
  for (let i = 0; i < (flat?.length ?? 0); i += 2) o[flat[i]] = flat[i + 1]
  return o
}
