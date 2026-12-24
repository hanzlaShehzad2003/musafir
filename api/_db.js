// Shared by the API functions. Online, everything is kept in one Postgres table (Neon, from the Vercel Marketplace).
// On your own computer `npm run dev` uses the small file database in scripts/local-db.mjs instead.
import { neon } from '@neondatabase/serverless'

const url = () => process.env.DATABASE_URL || process.env.POSTGRES_URL
export const ready = () => !!(url() || globalThis.musafirLocalDb)
export const json = (body, status = 200, headers = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } })

// A record is a key with one or more fields, for example `user:abc` with name, email and hash.
// A plain value uses the empty field name. `until` is when the row stops counting.
const TABLE = `create table if not exists records (
key text not null,
field text not null default '',
value text not null,
until timestamptz,
primary key (key, field)
)`
const LIVE = '(records.until is null or records.until > now())'
const SAVE = 'on conflict (key, field) do update set value = excluded.value, until = excluded.until'
const soon = (seconds) => (seconds ? new Date(Date.now() + seconds * 1000).toISOString() : null)

/** Each command becomes one SQL statement, its values, and a way to read the answer. */
const commands = {
  GET: (k) => [
    `select value from records where key = $1 and field = '' and ${LIVE}`,
    [k],
    (rows) => rows[0]?.value ?? null,
  ],
  SET: (k, v, ...options) => [
    // NX: only when the key is free. An expired row counts as free.
    `insert into records (key, value, until) values ($1, $2, $3) ${SAVE}` +
      (options.includes('NX') ? ` where not ${LIVE}` : '') +
      ' returning key',
    [k, String(v), soon(options.includes('EX') && options[options.indexOf('EX') + 1])],
    (rows) => (rows.length ? 'OK' : null),
  ],
  DEL: (k) => ['delete from records where key = $1 returning key', [k], (rows) => rows.length],
  INCR: (k) => [
    `insert into records (key, value) values ($1, '1') on conflict (key, field) do update set
value = case when ${LIVE} then (records.value::int + 1)::text else '1' end,
until = case when ${LIVE} then records.until end
returning value`,
    [k],
    (rows) => +rows[0].value,
  ],
  EXPIRE: (k, seconds, onlyNew) => [
    `update records set until = $2 where key = $1 and ${onlyNew ? 'until is null' : LIVE} returning key`,
    [k, soon(seconds)],
    (rows) => rows.length,
  ],
  HGETALL: (k) => [
    `select field, value from records where key = $1 and ${LIVE}`,
    [k],
    (rows) => rows.flatMap((r) => [r.field, r.value]),
  ],
  HLEN: (k) => [
    `select count(*)::int as n from records where key = $1 and ${LIVE}`,
    [k],
    (rows) => rows[0].n,
  ],
  HSET: (k, ...pairs) => [
    `insert into records (key, field, value) select $1, * from unnest($2::text[], $3::text[]) ${SAVE}`,
    [k, pairs.filter((_, i) => i % 2 === 0), pairs.filter((_, i) => i % 2).map(String)],
    () => pairs.length / 2,
  ],
  HDEL: (k, ...fields) => [
    'delete from records where key = $1 and field = any($2::text[]) returning field',
    [k, fields],
    (rows) => rows.length,
  ],
}
let sql, table
/** Runs a list of commands as one transaction and returns their results in order. */
export async function db(list) {
  if (!url()) return list.map(globalThis.musafirLocalDb)
  sql ??= neon(url())
  // The table is made on first use. Two first visitors at once is fine: the loser simply tries again.
  table ??= sql.query(TABLE).catch(() => sql.query(TABLE))
  await table.catch((e) => {
    table = undefined
    throw e
  })
  const steps = list.map(([name, ...args]) => commands[name](...args))
  // Now and then, rows that ran out are cleared away.
  if (Math.random() < 0.02) await sql.query('delete from records where until < now()')
  const rows = await sql.transaction(steps.map(([text, values]) => sql.query(text, values)))
  return rows.map((r, i) => steps[i][2](r))
}
/** HGETALL answers with [key, value, key, value]. */
export const toObject = (flat) => {
  const o = {}
  for (let i = 0; i < (flat?.length ?? 0); i += 2) o[flat[i]] = flat[i + 1]
  return o
}
