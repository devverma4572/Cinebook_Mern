import { randomBytes } from 'node:crypto'
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { afterAll, beforeAll, describe, it, expect, vi } from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import cookieParser from 'cookie-parser'
import express from 'express'
import { createApp } from '../src/app.js'
import { connect, disconnect } from '../src/config/database.js'
import { parseConfig, type Config } from '../src/config/env.js'
import { User } from '../src/modules/users/user.model.js'
import {
  Theatre,
  TheatreMember,
} from '../src/modules/theatres/theatre.model.js'
import {
  requireAuth,
  requirePlatformAdmin,
  requireTheatreMember,
  requireTheatreRole,
  cookieName,
} from '../src/middleware/authorization.js'
import { handleError } from '../src/utils/errors.js'

const origin = 'http://localhost:5173'
const base = '/api/v1/auth/'
let mongo: MongoMemoryServer
let config: Config
let app: ReturnType<typeof createApp>
const credentials = () => ({
  email: randomBytes(8).toString('hex') + '@example.org',
  password: randomBytes(16).toString('hex'),
})
const post = (path: string, server = app) =>
  request(server)
    .post(base + path)
    .set('Origin', origin)
async function session() {
  const input = credentials()
  await post('register')
    .send({ ...input, name: 'Test' })
    .expect(201)
  const result = await post('login').send(input).expect(200)
  return {
    cookie: result.headers['set-cookie'][0].split(';')[0],
    id: result.body.data.user.id,
  }
}
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({
    binary: { downloadDir: 'node_modules/.cache/mongodb-binaries' },
  })
  config = parseConfig({
    NODE_ENV: 'test',
    MONGODB_URI: mongo.getUri('cinebook_test'),
    FRONTEND_ORIGIN: origin,
    JWT_SECRET: randomBytes(32).toString('hex'),
    JWT_EXPIRES_IN: '1h',
    PORT: 5000,
  })
  app = createApp(config)
  await request(app).get('/api/v1/health').expect(503)
  await request(app)
    .get(base + 'me')
    .expect(503)
  await connect(config.MONGODB_URI)
}, 300000)
afterAll(async () => {
  await disconnect()
  await mongo?.stop()
})

describe('API', () => {
  it('checks readiness and rejects non-test databases', async () => {
    await request(app)
      .get('/api/v1/health')
      .expect(200, { data: { status: 'ok', database: 'connected' } })
    expect(() =>
      parseConfig({
        ...config,
        JWT_EXPIRES_IN: '1h',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/other',
      }),
    ).toThrow(/MONGODB_URI/)
  })
  it('registers, normalizes, hashes, hides credentials and rejects duplicates', async () => {
    const input = credentials()
    const result = await post('register')
      .send({
        ...input,
        email: ' ' + input.email.toUpperCase() + ' ',
        name: ' Test ',
      })
      .expect(201)
    expect(result.body.data.user).toMatchObject({
      email: input.email,
      name: 'Test',
      platformRole: 'user',
    })
    expect(result.text).not.toContain('password')
    const stored = await User.findOne({ email: input.email }).select(
      '+passwordHash',
    )
    expect(stored?.passwordHash).toMatch(/^\$2/)
    await post('register')
      .send({ ...input, name: 'Duplicate' })
      .expect(409)
  })
  it.each([
    { email: 'invalid' },
    { password: 'short' },
    { password: '\u00e9'.repeat(40) },
    { name: ' ' },
    { role: 'owner' },
    { platformRole: 'platform_admin' },
  ])('rejects invalid or privileged fields %#', async (override) => {
    await post('register')
      .send({ ...credentials(), name: 'Test', ...override })
      .expect(400)
  })
  it('rejects missing sessions and malformed cookies', async () => {
    await request(app)
      .get(base + 'me')
      .expect(401)
    await request(app)
      .get(base + 'me')
      .set('Cookie', cookieName + '=bad')
      .expect(401)
  })
  it('rejects expired tokens', async () => {
    const { id } = await session()
    const expired = jwt.sign({ sub: id }, config.JWT_SECRET, {
      issuer: 'cinebook',
      expiresIn: -1,
    })
    await request(app)
      .get(base + 'me')
      .set('Cookie', cookieName + '=' + expired)
      .expect(401)
  })
  it('checks credentials, restores and clears the browser session', async () => {
    const input = credentials()
    await post('register')
      .send({ ...input, name: 'Test' })
      .expect(201)
    await post('login')
      .send({ ...input, password: credentials().password })
      .expect(401)
    const browser = request.agent(app)
    const login = await browser
      .post(base + 'login')
      .set('Origin', origin)
      .send(input)
      .expect(200)
    expect(login.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Lax/)
    expect(login.text).not.toMatch(/password|token/i)
    const me = await browser.get(base + 'me').expect(200)
    expect(me.body.data.user.email).toBe(input.email)
    expect(me.text).not.toMatch(/password|token/i)
    await browser
      .post(base + 'logout')
      .set('Origin', origin)
      .send({})
      .expect(200)
    await browser.get(base + 'me').expect(401)
  })
  it('requires trusted origin and valid JSON', async () => {
    await request(app)
      .post(base + 'logout')
      .send({})
      .expect(403)
    await post('logout')
      .set('Origin', 'https://other.example')
      .send({})
      .expect(403)
    await post('login').type('json').send('{').expect(400)
    await post('login').send('bad').expect(415)
  })
  it('limits repeated attempts', async () => {
    const limited = createApp(config)
    for (let i = 0; i < 20; i++)
      await post('login', limited).send({}).expect(400)
    await post('login', limited).send({}).expect(429)
  })
  it('sets secure production cookies and checks CSRF for logout', async () => {
    const https = 'https://cinebook.example'
    const secure = createApp({
      ...config,
      NODE_ENV: 'production',
      FRONTEND_ORIGIN: https,
    })
    const input = credentials()
    await post('register', secure)
      .set('Origin', https)
      .send({ ...input, name: 'Test' })
      .expect(201)
    const login = await post('login', secure)
      .set('Origin', https)
      .send(input)
      .expect(200)
    expect(login.headers['set-cookie'][0]).toContain('Secure')
    await post('logout', secure)
      .set('Cookie', login.headers['set-cookie'][0].split(';')[0])
      .send({})
      .expect(403)
  })
  it('hides database errors', async () => {
    const lookup = vi.spyOn(User, 'findOne').mockImplementationOnce(() => {
      throw new Error('private detail')
    })
    try {
      await post('login')
        .send(credentials())
        .expect(500, { error: 'Internal server error' })
    } finally {
      lookup.mockRestore()
    }
  })
  it('checks current account, role, approval and membership for each request', async () => {
    const { cookie, id } = await session()
    const routes = express()
    routes.use(express.json(), cookieParser(), requireAuth(config))
    routes.get('/admin', requirePlatformAdmin, (_req, res) =>
      res.sendStatus(204),
    )
    routes.get('/theatre/:theatreId', requireTheatreMember, (_req, res) =>
      res.sendStatus(204),
    )
    routes.get('/owner/:theatreId', requireTheatreRole('owner'), (_req, res) =>
      res.sendStatus(204),
    )
    routes.use(handleError)
    const get = (path: string) =>
      request(routes).get(path).set('Cookie', cookie)
    await get('/admin').expect(403)
    const theatre = await Theatre.create({ name: 'A', owner: id })
    const other = await Theatre.create({
      name: 'B',
      owner: id,
      approvalStatus: 'approved',
    })
    const member = await TheatreMember.create({
      user: id,
      theatre: theatre.id,
      role: 'manager',
    })
    await expect(
      TheatreMember.create({ user: id, theatre: theatre.id, role: 'owner' }),
    ).rejects.toMatchObject({ code: 11000 })
    const path = '/theatre/' + theatre.id
    await get(path).expect(403)
    await get('/theatre/invalid').expect(403)
    theatre.approvalStatus = 'approved'
    await theatre.save()
    await get(path).expect(204)
    await get('/owner/' + theatre.id).expect(403)
    await get('/theatre/' + other.id + '?role=owner').expect(403)
    member.status = 'inactive'
    await member.save()
    await get(path).expect(403)
    await User.updateOne({ _id: id }, { platformRole: 'platform_admin' })
    await get('/admin').expect(204)
    await User.updateOne({ _id: id }, { status: 'disabled' })
    await get('/admin').expect(401)
  })
})
