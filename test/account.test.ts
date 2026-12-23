import { beforeEach, expect, test } from 'vitest'
// @ts-ignore plain JavaScript modules
import { GET, POST } from '../api/account.js'
// @ts-ignore
import { openLocalDb } from '../scripts/local-db.mjs'

const db = globalThis as any
let stored: unknown[]
beforeEach(() => {
  const run = openLocalDb()
  stored = []
  db.musafirLocalDb = (c: unknown[]) => (stored.push(c), run(c))
})
const post = (body: object, cookie = '', headers = {}) =>
  POST(
    new Request('https://app.test/api/account', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie, ...headers },
      body: JSON.stringify(body),
    }),
  ) as Promise<Response>
const read = (cookie = '') =>
  GET(new Request('https://app.test/api/account', { headers: { cookie } })) as Promise<Response>
const cookieOf = (r: Response) => r.headers.get('set-cookie')!.split(';')[0]
const ali = { email: 'ali@example.com', password: 'chai-and-samosa' }
const signUp = (x = {}) => post({ action: 'signup', name: 'Ali', ...ali, ...x })

test('sign up, then log in with any letter case, and a wrong password fails', async () => {
  expect((await signUp()).status).toBe(200)
  expect((await signUp()).status).toBe(409)
  expect((await post({ action: 'login', ...ali, email: ' ALI@Example.com ' })).status).toBe(200)
  const wrong = await post({ action: 'login', ...ali, password: 'nope-nope-nope' })
  const nobody = await post({ action: 'login', ...ali, email: 'x@example.com' })
  expect([wrong.status, nobody.status]).toEqual([401, 401])
  expect(await wrong.json()).toEqual(await nobody.json())
})
test('weak or missing details are refused', async () => {
  expect((await signUp({ password: 'short' })).status).toBe(400)
  expect((await signUp({ email: 'not-an-email' })).status).toBe(400)
  expect((await signUp({ name: '  ' })).status).toBe(400)
})
test('neither the password nor the session code is written to the database', async () => {
  const r = await signUp()
  const all = JSON.stringify(stored)
  expect(all).not.toContain(ali.password)
  expect(all).not.toContain(cookieOf(r).split('=')[1])
  expect(r.headers.get('set-cookie')).toMatch(/HttpOnly; SameSite=Lax.*Secure/)
  expect(await r.text()).not.toContain('hash')
})
test('each person sees only their own trips', async () => {
  const a = cookieOf(await signUp()),
    b = cookieOf(await signUp({ email: 'sara@example.com' }))
  const key = 't:' + 'a'.repeat(20)
  expect((await post({ action: 'save', data: { [key]: '{"x":1}' } }, a)).status).toBe(200)
  expect((await (await read(a)).json()).data).toEqual({ [key]: '{"x":1}' })
  expect((await (await read(b)).json()).data).toEqual({})
  expect((await read()).status).toBe(401)
  expect((await post({ action: 'save', data: { 'user:1': 'x' } }, a)).status).toBe(400)
})
test('logging out and changing the password end old sessions', async () => {
  const first = cookieOf(await signUp()),
    second = cookieOf(await post({ action: 'login', ...ali }))
  await post({ action: 'logout' }, first)
  expect((await read(first)).status).toBe(401)
  const third = cookieOf(await post({ action: 'login', ...ali }))
  const change = { action: 'password', password: ali.password, next: 'a-new-password' }
  expect((await post({ ...change, password: 'wrong-wrong' }, second)).status).toBe(403)
  const fresh = cookieOf(await post(change, second))
  expect((await read(third)).status).toBe(401)
  expect((await read(fresh)).status).toBe(200)
  expect((await post({ action: 'login', ...ali })).status).toBe(401)
})
test('deleting an account needs the password and removes everything', async () => {
  const a = cookieOf(await signUp())
  expect((await post({ action: 'delete', password: 'wrong-wrong' }, a)).status).toBe(403)
  expect((await post({ action: 'delete', password: ali.password }, a)).status).toBe(200)
  expect((await read(a)).status).toBe(401)
  expect((await signUp()).status).toBe(200)
})
test('guessing is slowed down and other sites are refused', async () => {
  await signUp()
  let last = 0
  for (let i = 0; i < 11; i++) last = (await post({ action: 'login', ...ali, password: 'guess-' + i })).status
  expect(last).toBe(429)
  expect((await post({ action: 'logout' }, '', { origin: 'https://evil.test' })).status).toBe(403)
})
