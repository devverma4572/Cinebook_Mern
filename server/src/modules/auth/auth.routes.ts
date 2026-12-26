import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { requireAuth } from '../../middleware/authorization.js'
import type { Config } from '../../config/env.js'
import { controllers } from './auth.controller.js'

export function authRoutes(config: Config) {
  const router = Router()
  const controller = controllers(config)
  const limit = (count: number) =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: count,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: 'Too many requests. Try again later.' },
    })
  const attempts = limit(20)
  router.use(limit(200))
  router.post('/register', attempts, controller.register)
  router.post('/login', attempts, controller.login)
  router.post('/logout', controller.logout)
  router.get('/me', requireAuth(config), controller.me)
  return router
}
