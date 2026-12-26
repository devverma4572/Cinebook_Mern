import { User } from '../src/modules/users/user.model.js'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { resolve } from 'node:path'
import { strict as assert } from 'node:assert'
import express from 'express'
import { chromium } from 'playwright-core'
import { MongoMemoryReplSet } from 'mongodb-memory-server-core'
import { createApp } from '../src/app.js'
import { connect, disconnect } from '../src/config/database.js'
import { parseConfig } from '../src/config/env.js'

const db = await MongoMemoryReplSet.create({
  replSet: { count: 1 },
  binary: { downloadDir: 'node_modules/.cache/mongodb-binaries' },
})
const host = express()
const server = host.listen(0, '127.0.0.1')
let browser
try {
  await once(server, 'listening')
  const address = server.address()
  assert(address && typeof address === 'object')
  const origin = 'http://127.0.0.1:' + address.port
  const config = parseConfig({
    NODE_ENV: 'test',
    PORT: address.port,
    FRONTEND_ORIGIN: origin,
    MONGODB_URI: db.getUri('cinebook_test'),
    JWT_EXPIRES_IN: '1h',
    JWT_SECRET: randomBytes(32).toString('hex'),
  })
  await connect(config.MONGODB_URI)
  const api = createApp(config)
  host.use((req, res, next) => {
    if (req.path.startsWith('/api/')) return api(req, res)
    next()
  })
  host.use(express.static('../client/dist'))
  host.get('/{*path}', (_req, res) =>
    res.sendFile(resolve('../client/dist/index.html')),
  )

  browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage()
  page.setDefaultTimeout(25000)
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === origin
      ? route.continue()
      : route.abort(),
  )
  const errors: string[] = []
  page.on('pageerror', (error) =>
    errors.push(error.stack?.slice(0, 550) ?? error.name),
  )
  const email = randomBytes(8).toString('hex') + '@example.org'
  const password = randomBytes(16).toString('hex')
  await page.goto(origin + '/register')
  await page.getByPlaceholder('Enter your full name').fill('Browser Test')
  await page.getByPlaceholder('you@example.com').fill(email)
  await page.getByPlaceholder('Create a password').fill(password)
  await page.getByPlaceholder('Confirm your password').fill(password)
  await page.locator('button[type=submit]').click()
  await page.getByText('Go to Login', { exact: false }).click()
  await page.getByPlaceholder('you@example.com').fill(email)
  await page.getByPlaceholder('Enter your password').fill(password)
  await page.locator('button[type=submit]').click()
  await page.waitForURL(origin + '/theatres')
  await page.reload()
  await page.getByLabel('Open profile menu').waitFor()
  await page.goto(origin + '/admin')
  await page.waitForURL(origin + '/theatres')
  await page.getByText('Register Your First Theatre').click()
  await page.getByPlaceholder('e.g. CineBook Cinemas').fill('Browser Cinema')
  await page.getByPlaceholder('e.g. CINE-MNP-01').fill('CHROME-01')
  await page
    .getByPlaceholder('Building, street', { exact: false })
    .fill('12 Test Street')
  await page.getByPlaceholder('City', { exact: true }).fill('Pune')
  await page.getByText('Submit Theatre for Approval').click()
  await page.getByText('Back to theatres', { exact: true }).click()
  await page.getByText('Under Review', { exact: true }).first().waitFor()
  const admin = await browser.newPage()
  admin.on('pageerror', (error) => errors.push(error.name))
  const adminEmail = 'admin-' + email
  const registration = await admin.request.post(
    origin + '/api/v1/auth/register',
    {
      headers: { Origin: origin },
      data: { email: adminEmail, password, name: 'Review' },
    },
  )
  assert.equal(registration.status(), 201)
  await User.updateOne(
    { email: adminEmail },
    { platformRole: 'platform_admin' },
  )
  await admin.goto(origin + '/login')
  await admin.getByPlaceholder('you@example.com').fill(adminEmail)
  await admin.getByPlaceholder('Enter your password').fill(password)
  await admin.locator('button[type=submit]').click()
  admin.once('dialog', (dialog) => dialog.accept())
  await admin.getByRole('button', { name: /Approve Theatre/ }).click()
  await admin
    .getByText('Browser Cinema', { exact: true })
    .waitFor({ state: 'hidden' })
  await admin.close()
  await page.reload()
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  await page.getByRole('link', { name: 'Screens & Seat Layout' }).click()
  await page.getByRole('button', { name: 'Add Audi', exact: true }).click()
  await page.getByPlaceholder('e.g. Audi 01').fill('Hall One')
  await page.getByRole('button', { name: 'Create Auditorium' }).click()
  await page.getByText('View Radial Seat Map').click()
  await page.getByLabel('Seat A1, General, available', { exact: true }).click()
  await page.getByLabel('Ticket price', { exact: true }).fill('260.55')
  await page.getByLabel('Seat availability').selectOption('blocked')
  await page.getByText('Apply to selected seats').click()
  await page.getByRole('button', { name: 'Save layout', exact: true }).click()
  await page.getByText('Seat layout saved successfully.').waitFor()
  await page.reload()
  await page
    .getByLabel('Select auditorium', { exact: true })
    .selectOption({ label: 'Hall One' })
  await page.getByText('View Radial Seat Map').click()
  const saved = page.getByLabel('Seat A1, General, blocked', { exact: true })
  await saved.waitFor()
  assert.match((await saved.getAttribute('title')) ?? '', /260[.]55/)
  await page.goto(origin + '/theatres')
  await page.getByLabel('Open profile menu').click()
  await page.getByText('Logout', { exact: true }).click()
  await page.waitForURL(origin + '/login')
  await page.goto(origin + '/account')
  await page.waitForURL(origin + '/login')
  assert.deepEqual(errors, [])
  console.info('Browser authentication, approval and seating checks passed')
} finally {
  await browser?.close()
  server.close()
  await disconnect()
  await db.stop()
}
