// A small stand-in for the online database so accounts and invite links work on your own computer.
// Everything is kept in .data/db.json, which Git ignores. Delete that file to start again.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

export function openLocalDb(file) {
  let db = {}
  try {
    if (file) db = JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    /* first run */
  }
  const save = () => {
    if (!file) return
    mkdirSync(new URL('.', file), { recursive: true })
    writeFileSync(file, JSON.stringify(db))
  }
  const live = (k) => {
    if (db[k]?.until && db[k].until < Date.now()) delete db[k]
    return db[k]
  }
  const run = {
    GET: (k) => live(k)?.v ?? null,
    SET(k, v, ...o) {
      if (o.includes('NX') && live(k)) return null
      const s = o.includes('EX') && o[o.indexOf('EX') + 1]
      db[k] = { v: String(v), ...(s && { until: Date.now() + s * 1000 }) }
      return 'OK'
    },
    DEL: (k) => (live(k) ? (delete db[k], 1) : 0),
    INCR(k) {
      const x = live(k) ?? (db[k] = { v: 0 })
      return (x.v = +x.v + 1)
    },
    EXPIRE(k, s, nx) {
      const x = live(k)
      if (!x || (nx && x.until)) return 0
      x.until = Date.now() + s * 1000
      return 1
    },
    HGETALL: (k) => Object.entries(live(k)?.v ?? {}).flat(),
    HLEN: (k) => Object.keys(live(k)?.v ?? {}).length,
    HSET(k, ...a) {
      const x = live(k) ?? (db[k] = { v: {} })
      for (let i = 0; i < a.length; i += 2) x.v[a[i]] = String(a[i + 1])
      return a.length / 2
    },
    HDEL(k, ...a) {
      const x = live(k)
      if (x) for (const f of a) delete x.v[f]
      return a.length
    },
  }
  return ([command, ...args]) => {
    const result = run[command](...args)
    save()
    return result
  }
}
