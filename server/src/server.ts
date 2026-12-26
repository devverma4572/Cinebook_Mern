import 'dotenv/config'
import { once } from 'node:events'
import { createApp } from './app.js'
import { parseConfig } from './config/env.js'
import { connect, disconnect } from './config/database.js'

async function start() {
  const config = parseConfig(process.env)
  await connect(config.MONGODB_URI)
  const server = createApp(config).listen(config.PORT)
  await once(server, 'listening')
  console.info('API listening on port', config.PORT)
  let stopping = false
  function stop() {
    if (stopping) return
    stopping = true
    const timer = setTimeout(() => server.closeAllConnections(), 10000)
    timer.unref()
    server.close(() => {
      clearTimeout(timer)
      disconnect()
        .then(() => console.info('MongoDB disconnected'))
        .catch(() => {
          console.error('Database shutdown failed')
          process.exitCode = 1
        })
    })
  }
  process.once('SIGTERM', stop)
  process.once('SIGINT', stop)
}
start().catch(async (error) => {
  console.error(
    error instanceof Error && error.message.startsWith('Invalid configuration:')
      ? error.message
      : 'API startup failed. Check database and listener settings.',
  )
  process.exitCode = 1
  await disconnect()
})
