// Accounts: sign up, log in, log out, and the trips saved to an account.
// Passwords are stored only as salted scrypt hashes. The browser holds a random session code in a cookie
// that page scripts cannot read, and the database holds only a hash of that code.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { json, ready, redis, toObject } from './_db.js'

const DAYS = 30
const AGE = 60 * 60 * 24 * DAYS
const COOKIE = 'musafir_session'
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const KEY = /^(t:[a-z0-9]{20}|saved|theme)$/
const sha = (x) => createHash('sha256').update(x).digest('hex')
const letters = 'abcdefghijkmnpqrstuvwxyz23456789'
const newId = () => [...randomBytes(10)].map((x) => letters[x % 32]).join('')

const derive = (password, salt) =>
  new Promise((done, fail) =>
    scrypt(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (e, key) =>
      e ? fail(e) : done(key),
    ),
  )
async function hash(password) {
  const salt = randomBytes(16)
  return salt.toString('hex') + ':' + (await derive(password, salt)).toString('hex')
}
async function matches(password, stored) {
  // With no such account, do the same work anyway so the answer takes just as long.
  const [salt, key] = (stored || '00'.repeat(16) + ':' + '00'.repeat(32)).split(':')
  return (
    timingSafeEqual(await derive(password, Buffer.from(salt, 'hex')), Buffer.from(key, 'hex')) && !!stored
  )
}

const cookie = (request, value, age) =>
  `${COOKIE}=${value}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${age}` +
  (new URL(request.url).protocol === 'https:' ? '; Secure' : '')
const codeOf = (request) =>
  (request.headers.get('cookie') || '').match(new RegExp(`(?:^|; )${COOKIE}=([a-f0-9]{64})`))?.[1]

async function openSession(request, id, version, user) {
  const code = randomBytes(32).toString('hex')
  await redis([['SET', 'session:' + sha(code), id + ':' + version, 'EX', AGE]])
  return json({ user: { id, ...user } }, 200, { 'set-cookie': cookie(request, code, AGE) })
}
/** The logged-in user, or null. Changing the password raises `version`, which ends every older session. */
async function current(request) {
  const code = codeOf(request)
  if (!code) return null
  const [value] = await redis([['GET', 'session:' + sha(code)]])
  if (!value) return null
  const [id, version] = value.split(':')
  const user = toObject((await redis([['HGETALL', 'user:' + id]]))[0])
  return user.email && user.version === version ? { id, ...user } : null
}
/** Slows down password guessing: 10 tries per email and 40 per connection every 15 minutes. */
async function tooMany(request, email) {
  const ip = request.headers.get('x-real-ip') || 'local'
  const keys = ['try:' + sha(email), 'try:' + sha('ip ' + ip)]
  const [a, , b] = await redis(
    keys.flatMap((k) => [
      ['INCR', k],
      ['EXPIRE', k, 900, 'NX'],
    ]),
  )
  return a > 10 || b > 40
}
const bad = (error, status = 400) => json({ error }, status)
const passwordProblem = (p) =>
  typeof p !== 'string' || p.length < 8
    ? 'Use at least 8 characters for the password.'
    : p.length > 200
      ? 'That password is too long.'
      : ''

export async function GET(request) {
  if (!ready()) return bad('Accounts are not switched on', 501)
  try {
    const me = await current(request)
    if (!me) return bad('Please log in again.', 401)
    const [flat] = await redis([['HGETALL', 'data:' + me.id]])
    return json({ user: { id: me.id, name: me.name, email: me.email }, data: toObject(flat) })
  } catch {
    return bad('Couldn’t reach the server. Try again in a moment.', 503)
  }
}

export async function POST(request) {
  if (!ready()) return bad('Accounts are not switched on', 501)
  // Only this site's own pages may change an account.
  const origin = request.headers.get('origin')
  const host = request.headers.get('host') || new URL(request.url).host
  if (origin && origin.replace(/^https?:\/\//, '') !== host) return bad('Not allowed', 403)
  if (!request.headers.get('content-type')?.startsWith('application/json')) return bad('Bad request')
  const text = await request.text()
  if (text.length > 1_000_000) return bad('Too much to save at once.', 413)
  let body
  try {
    body = JSON.parse(text) || {}
  } catch {
    return bad('Bad request')
  }
  const { action, password } = body
  const email = String(body.email || '')
    .trim()
    .toLowerCase()
  const name = String(body.name || '')
    .trim()
    .slice(0, 24)
  try {
    if (action === 'signup') {
      if (!name) return bad('Enter your name.')
      if (!EMAIL.test(email) || email.length > 120) return bad('Enter a valid email address.')
      const problem = passwordProblem(password)
      if (problem) return bad(problem)
      if (await tooMany(request, email)) return bad('Too many tries. Wait 15 minutes, then try again.', 429)
      const id = newId(),
        hashed = await hash(password)
      const [free] = await redis([['SET', 'email:' + email, id, 'NX']])
      if (!free) return bad('This email already has an account. Log in instead.', 409)
      await redis([['HSET', 'user:' + id, 'name', name, 'email', email, 'hash', hashed, 'version', '1']])
      return openSession(request, id, 1, { name, email })
    }
    if (action === 'login') {
      if (!email || typeof password !== 'string' || password.length > 200)
        return bad('Enter your email and password.')
      if (await tooMany(request, email)) return bad('Too many tries. Wait 15 minutes, then try again.', 429)
      const [id] = await redis([['GET', 'email:' + email]])
      const user = id ? toObject((await redis([['HGETALL', 'user:' + id]]))[0]) : {}
      if (!(await matches(password, user.hash))) return bad('Wrong email or password.', 401)
      await redis([['DEL', 'try:' + sha(email)]])
      return openSession(request, id, user.version, { name: user.name, email })
    }
    if (action === 'logout') {
      const code = codeOf(request)
      if (code) await redis([['DEL', 'session:' + sha(code)]])
      return json({ ok: true }, 200, { 'set-cookie': cookie(request, '', 0) })
    }

    const me = await current(request)
    if (!me) return bad('Please log in again.', 401)
    if (action === 'save') {
      const entries = body.data && typeof body.data === 'object' ? Object.entries(body.data) : []
      const wrong = ([k, v]) => !KEY.test(k) || (v !== null && (typeof v !== 'string' || v.length > 100_000))
      if (!entries.length || entries.length > 200 || entries.some(wrong)) return bad('Bad request')
      const put = entries.filter(([, v]) => v !== null).flat()
      const del = entries.filter(([, v]) => v === null).map(([k]) => k)
      const key = 'data:' + me.id
      const [size] = await redis([['HLEN', key]])
      if (size + put.length / 2 > 400) return bad('This account is full. Delete some old trips.', 409)
      await redis([
        ...(put.length ? [['HSET', key, ...put]] : []),
        ...(del.length ? [['HDEL', key, ...del]] : []),
      ])
      return json({ ok: true })
    }
    if (action === 'profile') {
      if (!name) return bad('Enter your name.')
      await redis([['HSET', 'user:' + me.id, 'name', name]])
      return json({ user: { id: me.id, name, email: me.email } })
    }
    if (action === 'password' || action === 'delete') {
      if (await tooMany(request, me.email))
        return bad('Too many tries. Wait 15 minutes, then try again.', 429)
      if (typeof password !== 'string' || password.length > 200 || !(await matches(password, me.hash)))
        return bad('That isn’t your current password.', 403)
      await redis([['DEL', 'try:' + sha(me.email)]])
      if (action === 'delete') {
        await redis([
          ['DEL', 'data:' + me.id],
          ['DEL', 'user:' + me.id],
          ['DEL', 'email:' + me.email],
          ['DEL', 'session:' + sha(codeOf(request))],
        ])
        return json({ ok: true }, 200, { 'set-cookie': cookie(request, '', 0) })
      }
      const problem = passwordProblem(body.next)
      if (problem) return bad(problem)
      const version = String(+me.version + 1)
      await redis([['HSET', 'user:' + me.id, 'hash', await hash(body.next), 'version', version]])
      return openSession(request, me.id, version, { name: me.name, email: me.email })
    }
    return bad('Bad request')
  } catch {
    return bad('Couldn’t reach the server. Try again in a moment.', 503)
  }
}
