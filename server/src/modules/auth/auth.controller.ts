import type { RequestHandler, CookieOptions } from 'express'
import type { Config } from '../../config/env.js'
import { cookieName } from '../../middleware/authorization.js'
import { registerInput, loginInput } from './auth.validation.js'
import * as auth from './auth.service.js'

export function controllers(
  config: Config,
): Record<'register' | 'login' | 'logout' | 'me', RequestHandler> {
  const options: CookieOptions = {
    httpOnly: true,
    secure: config.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/v1',
  }
  return {
    register: async (req, res) => {
      const user = await auth.register(registerInput.parse(req.body))
      res.status(201).json({ data: { user } })
    },
    login: async (req, res) => {
      const { user, token } = await auth.login(
        loginInput.parse(req.body),
        config,
      )
      const maxAge = config.JWT_EXPIRES_IN * 1000
      res.cookie(cookieName, token, { ...options, maxAge })
      res.json({ data: { user, expiresAt: Date.now() + maxAge } })
    },
    logout: (_req, res) => {
      res.clearCookie(cookieName, options)
      res.json({ data: null })
    },
    me: (_req, res) => {
      const { user, expiresAt } = res.locals
      res.json({ data: { user, expiresAt } })
    },
  }
}
