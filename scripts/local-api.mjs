// Runs the functions in api/ inside `npm run dev` and `npm run preview`, the way Vercel runs them online.
import { loadEnv } from 'vite'
import { openLocalDb } from './local-db.mjs'

async function answer(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`)
  const name = url.pathname.match(/^\/api\/([a-z]+)$/)?.[1]
  const functions = {
    trip: () => import('../api/trip.js'),
    account: () => import('../api/account.js'),
    hotels: () => import('../api/hotels.js'),
    assistant: () => import('../api/assistant.js'),
  }
  const run = name && functions[name] && (await functions[name]())[req.method]
  if (!run) {
    res.statusCode = 404
    return res.end()
  }
  const chunks = []
  for await (const c of req) chunks.push(c)
  const body = chunks.length ? Buffer.concat(chunks) : undefined
  const reply = await run(new Request(url, { method: req.method, headers: req.headers, body }))
  res.writeHead(reply.status, Object.fromEntries(reply.headers))
  res.end(await reply.text())
}
const start = (server) => {
  // Keys from .env.local reach the functions here, never the browser.
  for (const [k, v] of Object.entries(loadEnv('development', process.cwd(), 'AI_'))) process.env[k] ??= v
  globalThis.musafirLocalDb ??= openLocalDb(new URL('../.data/db.json', import.meta.url))
  server.middlewares.use((req, res, next) =>
    req.url.startsWith('/api/') ? answer(req, res).catch(next) : next(),
  )
}
export const localApi = () => ({ name: 'local-api', configureServer: start, configurePreviewServer: start })
