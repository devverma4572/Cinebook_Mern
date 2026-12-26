import { theatreRoutes } from './modules/theatres/theatre.routes.js'
import { requireAuth } from './middleware/authorization.js'
import express from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import type { Config } from './config/env.js'
import { ready } from './config/database.js'
import { authRoutes } from './modules/auth/auth.routes.js'
import { handleError, HttpError } from './utils/errors.js'

export function createApp(config: Config) {
  const app = express()
  app.use(helmet())
  app.use((req, res, next) => {
    const start = Date.now()
    res.set('Cache-Control', 'no-store')
    res.on('finish', () =>
      console.info(
        req.method,
        req.route?.path ?? 'unmatched',
        res.statusCode,
        Date.now() - start,
        'ms',
      ),
    )
    // Browser writes must originate from the configured same-origin UI.
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (req.get('Origin') !== config.FRONTEND_ORIGIN)
        throw new HttpError(403, 'Untrusted origin')
      if (!req.is('application/json'))
        throw new HttpError(415, 'JSON body required')
    }
    next()
  })
  app.use(cookieParser())
  app.get('/api/v1/health', (_req, res) => {
    const connected = ready()
    res.status(connected ? 200 : 503).json({
      data: {
        status: connected ? 'ok' : 'unavailable',
        database: connected ? 'connected' : 'disconnected',
      },
    })
  })
  app.use(
    '/api/v1/auth',
    (req, _res, next) => {
      if (!ready() && req.path !== '/logout')
        throw new HttpError(503, 'Service unavailable')
      next()
    },
    express.json({ limit: '16kb' }),
    authRoutes(config),
  )
  app.use(
    '/api/v1',
    (_req, _res, next) => {
      if (!ready()) throw new HttpError(503, 'Service unavailable')
      next()
    },
    requireAuth(config),
    theatreRoutes(),
  )
  app.use((_req, _res, next) => next(new HttpError(404, 'Route not found')))
  app.use(handleError)
  return app
}
