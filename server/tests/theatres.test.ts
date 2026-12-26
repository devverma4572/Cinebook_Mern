import { randomBytes } from 'node:crypto'
import { MongoMemoryReplSet } from 'mongodb-memory-server-core'
import request from 'supertest'
import { beforeAll, afterAll, it, expect, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { connect, disconnect } from '../src/config/database.js'
import { parseConfig } from '../src/config/env.js'
import { User } from '../src/modules/users/user.model.js'
import {
  Theatre,
  TheatreMember,
} from '../src/modules/theatres/theatre.model.js'
import { SeatLayout } from '../src/modules/seat-layouts/layout.model.js'

let db: MongoMemoryReplSet
let app: ReturnType<typeof createApp>
let owner: string, admin: string, other: string
const origin = 'http://localhost:5173'
const root = '/api/v1/theatres'
const room = {
  name: 'One',
  rowsCount: 1,
  seatsPerRow: 2,
  seatCapacity: 2,
  soundSystem: 'Stereo',
  projection: '2D',
}
const category = {
  id: 'general',
  name: 'General',
  color: '#aabbcc',
  pricePaise: 25050,
}
const seat = {
  id: 'seat1',
  row: 'A',
  number: 1,
  categoryId: 'general',
  status: 'available',
  pricePaise: 25050,
}
function config() {
  return {
    version: 1,
    categories: [category],
    sections: [
      {
        id: 'main',
        name: 'Main',
        rows: [
          {
            id: 'row1',
            label: 'A',
            categoryId: 'general',
            aislesAfter: [1],
            seats: [{ ...seat }, { ...seat, id: 'seat2', number: 2 }],
          },
        ],
      },
    ],
  }
}
async function account(name: string) {
  const credentials = {
    email: name + '@example.org',
    password: randomBytes(16).toString('hex'),
  }
  await request(app)
    .post('/api/v1/auth/register')
    .set('Origin', origin)
    .send({ ...credentials, name })
    .expect(201)
  if (name === 'admin')
    await User.updateOne(
      { email: credentials.email },
      { platformRole: 'platform_admin' },
    )
  const result = await request(app)
    .post('/api/v1/auth/login')
    .set('Origin', origin)
    .send(credentials)
    .expect(200)
  return result.headers['set-cookie'][0].split(';')[0]
}
beforeAll(async () => {
  db = await MongoMemoryReplSet.create({
    binary: { downloadDir: 'node_modules/.cache/mongodb-binaries' },
    replSet: { count: 1 },
  })
  const env = parseConfig({
    NODE_ENV: 'test',
    PORT: 5000,
    FRONTEND_ORIGIN: origin,
    MONGODB_URI: db.getUri('cinebook_test'),
    JWT_SECRET: randomBytes(32).toString('hex'),
    JWT_EXPIRES_IN: '1h',
  })
  await connect(env.MONGODB_URI)
  app = createApp(env)
  owner = await account('owner')
  other = await account('other')
  admin = await account('admin')
}, 300000)
afterAll(async () => {
  await disconnect()
  await db?.stop()
})
function api(
  method: 'get' | 'post' | 'patch' | 'put' | 'delete',
  path: string,
  cookie = owner,
) {
  return request(app)[method](path).set('Cookie', cookie).set('Origin', origin)
}
const form = () => ({
  name: 'Test Cinema',
  city: 'Pune',
  address: 'Test Street',
  theatreCode: randomBytes(8).toString('hex'),
})
async function theatre(approved = true, cookie = owner) {
  const result = await api('post', root, cookie).send(form()).expect(201)
  const path = root + '/' + result.body.data._id
  if (approved)
    await api('patch', path + '/approval', admin)
      .send({ approvalStatus: 'approved' })
      .expect(200)
  return path
}
async function screen(path: string, name = 'One') {
  const created = await api('post', path + '/auditoriums')
    .send({ ...room, name })
    .expect(201)
  return path + '/auditoriums/' + created.body.data._id
}
it('creates owner membership atomically and shows pending registrations only to members', async () => {
  const input = form()
  const result = await api('post', root).send(input).expect(201)
  const t = result.body.data
  expect(t.approvalStatus).toBe('pending')
  expect(
    await TheatreMember.exists({
      theatre: t._id,
      user: t.owner,
      role: 'owner',
      status: 'active',
    }),
  ).toBeTruthy()
  await api('post', root).send(input).expect(409)
  await api('post', root)
    .send({ ...form(), role: 'admin' })
    .expect(400)
  await api('post', root)
    .send({ ...form(), approvalStatus: 'approved' })
    .expect(400)
  expect(
    (await api('get', root + '/my')).body.data.some(
      (r: { _id: string }) => r._id === t._id,
    ),
  ).toBe(true)
  expect((await api('get', root + '/memberships', other)).body.data).toEqual([])
  await api('get', root + '/' + t._id + '/auditoriums').expect(403)
})
it('rolls back theatre on membership write failure', async () => {
  const input = form()
  const write = vi
    .spyOn(TheatreMember.prototype, 'save')
    .mockRejectedValueOnce(new Error('injected membership failure'))
  try {
    await api('post', root)
      .send(input)
      .expect(500, { error: 'Internal server error' })
  } finally {
    write.mockRestore()
  }
  expect(
    await Theatre.exists({ theatreCode: input.theatreCode.toUpperCase() }),
  ).toBeNull()
})
it('restricts review and preserves rejection reason', async () => {
  const path = await theatre(false)
  await api('get', '/api/v1/admin/theatres').expect(403)
  await api('get', '/api/v1/admin/theatres', admin).expect(200)
  await api('patch', path + '/approval')
    .send({ approvalStatus: 'approved' })
    .expect(403)
  await api('patch', path + '/approval', admin)
    .send({ approvalStatus: 'rejected' })
    .expect(400)
  await api('patch', path + '/approval', admin)
    .send({ approvalStatus: 'rejected', rejectionReason: 'Incomplete' })
    .expect(200)
  expect((await api('get', path)).body.data.rejectionReason).toBe('Incomplete')
  await api('patch', path + '/approval', admin)
    .send({ approvalStatus: 'approved' })
    .expect(409)
  const own = await theatre(false, admin)
  await api('patch', own + '/approval', admin)
    .send({ approvalStatus: 'approved' })
    .expect(409)
})
it('scopes profile and operational status to authorized users', async () => {
  const path = await theatre()
  await api('get', path, other).expect(403)
  await api('patch', path, other).send({ city: 'Mumbai' }).expect(403)
  await api('patch', path).send({ owner: 'other' }).expect(400)
  await api('patch', path).send({ city: 'Mumbai' }).expect(200)
  expect((await api('get', path)).body.data.city).toBe('Mumbai')
  await api('patch', path + '/status')
    .send({ status: 'inactive' })
    .expect(200)
  await api('get', path + '/auditoriums').expect(403)
  await api('patch', path + '/status')
    .send({ status: 'active' })
    .expect(200)
  await api('get', path + '/auditoriums').expect(200)
})
it('validates dimensions, lists, edits and retains inactive auditoriums', async () => {
  const path = await theatre()
  for (const seatsPerRow of [0, 3, 41, 1.5])
    await api('post', path + '/auditoriums')
      .send({ ...room, seatsPerRow })
      .expect(400)
  const hall = await screen(path)
  await api('post', path + '/auditoriums')
    .send(room)
    .expect(409)
  expect((await api('get', path + '/auditoriums')).body.data).toHaveLength(1)
  await api('patch', hall).send({ name: 'Two' }).expect(200)
  await api('patch', hall + '/status')
    .send({ status: 'inactive' })
    .expect(200)
  expect((await api('get', hall)).body.data).toMatchObject({
    name: 'Two',
    status: 'inactive',
  })
  await api('get', hall + '/layout').expect(409)
})
it('round trips prices and rejects stale revisions and incompatible resize', async () => {
  const hall = await screen(await theatre())
  const path = hall + '/layout'
  const data = { revision: 0, config: config() }
  await api('put', path).send(data).expect(200)
  expect((await api('get', path)).body.data).toMatchObject({
    ...data,
    revision: 1,
  })
  await api('put', path).send(data).expect(409)
  await api('put', path)
    .send({ ...data, revision: 1 })
    .expect(200)
  await api('patch', hall).send({ seatCapacity: 3, seatsPerRow: 3 }).expect(409)
  expect(
    await SeatLayout.countDocuments({ auditorium: hall.split('/').pop() }),
  ).toBe(1)
})
it('rejects duplicate seats, unknown categories, invalid prices, aisles and over-capacity layouts', async () => {
  const hall = await screen(await theatre())
  for (const invalid of [
    { id: 'seat2' },
    { categoryId: 'unknown' },
    { pricePaise: -1 },
    { pricePaise: 2.5 },
    { row: 'B' },
  ]) {
    const data = config()
    Object.assign(data.sections[0].rows[0].seats[0], invalid)
    await api('put', hall + '/layout')
      .send({ revision: 0, config: data })
      .expect(400)
  }
  const data = config()
  data.sections[0].rows[0].aislesAfter = [2]
  await api('put', hall + '/layout')
    .send({ revision: 0, config: data })
    .expect(400)
  data.sections[0].rows[0].seats.push({ ...seat, id: 'third', number: 3 })
  await api('put', hall + '/layout')
    .send({ revision: 0, config: data })
    .expect(400)
  expect((await api('get', hall + '/layout')).body.data).toBeNull()
})
it('prevents foreign writes even if IDs are substituted under an authorized parent', async () => {
  const path = await theatre(),
    hall = await screen(path),
    second = await theatre()
  await api('put', hall + '/layout', other)
    .send({ revision: 0, config: config() })
    .expect(403)
  await api('get', hall, other).expect(403)
  await api('put', hall.replace(path, second) + '/layout')
    .send({ revision: 0, config: config() })
    .expect(404)
})
it('creates, lists, applies, renames and deletes scoped templates', async () => {
  const path = await theatre(),
    templates = path + '/layout-templates'
  const source = await screen(path),
    target = await screen(path, 'Two')
  await api('put', source + '/layout')
    .send({ revision: 0, config: config() })
    .expect(200)
  const result = await api('post', templates)
    .send({ name: 'Standard', config: config() })
    .expect(201)
  const templateId = result.body.data._id
  await api('get', templates, other).expect(403)
  expect((await api('get', templates)).body.data).toHaveLength(1)
  const foreign = await screen(await theatre())
  await api('post', foreign + '/apply-template')
    .send({ templateId })
    .expect(404)
  const draft = await api('post', target + '/apply-template')
    .send({ templateId })
    .expect(200)
  expect(draft.body.data).toEqual(config())
  expect((await api('get', target + '/layout')).body.data).toBeNull()
  await api('put', target + '/layout')
    .send({ revision: 0, config: draft.body.data })
    .expect(200)
  await api('patch', templates + '/' + templateId)
    .send({ name: 'Updated' })
    .expect(200)
  await api('delete', templates + '/' + templateId)
    .send({})
    .expect(200)
  expect((await api('get', templates)).body.data).toEqual([])
})

it('checks account membership even for platform admins and blocks inactive users', async () => {
  const path = await theatre()
  const hall = await screen(path)
  await api('get', hall, admin).expect(403)
  const user = await User.findOne({ email: 'other@example.org' }).orFail()
  const member = await TheatreMember.create({
    theatre: path.split('/').pop(),
    user: user._id,
    role: 'manager',
  })
  await api('get', hall, other).expect(200)
  await api('patch', path + '/status', other)
    .send({ status: 'inactive' })
    .expect(403)
  member.status = 'inactive'
  await member.save()
  await api('get', hall, other).expect(403)
  await api('get', path, other).expect(403)
  await request(app).get(hall).expect(401)
})
it('rejects incompatible template drafts and invalid category prices', async () => {
  const path = await theatre()
  const created = await api('post', path + '/auditoriums')
    .send({ ...room, seatCapacity: 1, seatsPerRow: 1 })
    .expect(201)
  const hall = path + '/auditoriums/' + created.body.data._id
  const templates = path + '/layout-templates'
  const invalid = { ...config(), categories: [{ ...category, pricePaise: -1 }] }
  await api('post', templates)
    .send({ name: 'Bad', config: invalid })
    .expect(400)
  const result = await api('post', templates)
    .send({ name: 'Wide', config: config() })
    .expect(201)
  await api('post', hall + '/apply-template')
    .send({ templateId: result.body.data._id })
    .expect(400)
})
