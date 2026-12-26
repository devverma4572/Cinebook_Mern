import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { isObjectIdOrHexString } from 'mongoose'
import { User, platformRoles } from '../modules/users/user.model.js'
import {
  Theatre,
  TheatreMember,
  theatreRoles,
} from '../modules/theatres/theatre.model.js'
import { publicUser } from '../modules/auth/auth.service.js'
import { HttpError } from '../utils/errors.js'
import type { Config } from '../config/env.js'

export const cookieName = 'cinebook_session'
const unauthorized = () => new HttpError(401, 'Sign in required')
const forbidden = () => new HttpError(403, 'Access denied')

export function requireAuth(config: Config): RequestHandler {
  return async (req, res, next) => {
    let claims
    try {
      claims = jwt.verify(req.cookies?.[cookieName], config.JWT_SECRET, {
        algorithms: ['HS256'],
        issuer: 'cinebook',
      })
    } catch {
      throw unauthorized()
    }
    if (
      typeof claims === 'string' ||
      !claims.exp ||
      typeof claims.sub !== 'string' ||
      !isObjectIdOrHexString(claims.sub)
    )
      throw unauthorized()
    const user = await User.findOne({ _id: claims.sub, status: 'active' })
    if (!user) throw unauthorized()
    res.locals.user = publicUser(user)
    res.locals.expiresAt = claims.exp * 1000
    next()
  }
}

export function requireRole(
  ...roles: (typeof platformRoles)[number][]
): RequestHandler {
  return (_req, res, next) => {
    if (!res.locals.user) throw unauthorized()
    if (!roles.includes(res.locals.user.platformRole)) throw forbidden()
    next()
  }
}
export const requirePlatformAdmin = requireRole('platform_admin')

export function requireTheatreRole(
  ...roles: (typeof theatreRoles)[number][]
): RequestHandler {
  return async (req, res, next) => {
    if (!res.locals.user) throw unauthorized()
    const theatre = req.params.theatreId
    if (typeof theatre !== 'string' || !isObjectIdOrHexString(theatre))
      throw forbidden()
    const member = await TheatreMember.findOne({
      user: res.locals.user.id,
      theatre,
      status: 'active',
    })
    if (!member || (roles.length && !roles.includes(member.role)))
      throw forbidden()
    if (
      !(await Theatre.exists({
        _id: theatre,
        status: 'active',
        approvalStatus: 'approved',
      }))
    )
      throw forbidden()
    res.locals.membership = member
    next()
  }
}
export const requireTheatreMember = requireTheatreRole()
