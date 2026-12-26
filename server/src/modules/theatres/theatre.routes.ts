import express from 'express'
import {
  requirePlatformAdmin,
  requireTheatreMember,
} from '../../middleware/authorization.js'
import { Theatre } from './theatre.model.js'
import * as service from './theatre.service.js'
import {
  objectId,
  registration,
  review,
  status,
  update,
} from './theatre.validation.js'
import { auditoriumRoutes } from '../auditoriums/auditorium.routes.js'
import { templateRoutes } from '../seat-layouts/layout.routes.js'

export function theatreRoutes() {
  const router = express.Router()
  const json = express.json({ limit: '16kb' })
  router.get('/admin/theatres', requirePlatformAdmin, async (_req, res) => {
    res.json({ data: await Theatre.find().sort({ createdAt: -1 }).lean() })
  })
  router.post('/theatres', json, async (req, res) => {
    res
      .status(201)
      .json({
        data: await service.register(
          res.locals.user.id,
          registration.parse(req.body),
        ),
      })
  })
  router.get(['/theatres/my', '/theatres/memberships'], async (_req, res) => {
    res.json({ data: await service.memberships(res.locals.user.id) })
  })
  const path = '/theatres/:theatreId'
  router.get(path, async (req, res) => {
    res.json({
      data: await service.getTheatre(
        res.locals.user.id,
        objectId.parse(req.params.theatreId),
      ),
    })
  })
  router.patch(path, requireTheatreMember, json, async (req, res) => {
    res.json({
      data: await service.edit(
        objectId.parse(req.params.theatreId),
        update.parse(req.body),
      ),
    })
  })
  router.patch(
    path + '/approval',
    requirePlatformAdmin,
    json,
    async (req, res) => {
      res.json({
        data: await service.decide(
          res.locals.user.id,
          objectId.parse(req.params.theatreId),
          review.parse(req.body),
        ),
      })
    },
  )
  router.patch(path + '/status', json, async (req, res) => {
    const user = res.locals.user
    res.json({
      data: await service.changeStatus(
        user.id,
        user.platformRole === 'platform_admin',
        objectId.parse(req.params.theatreId),
        status.parse(req.body).status,
      ),
    })
  })
  router.use(path + '/auditoriums', requireTheatreMember, auditoriumRoutes())
  router.use(path + '/layout-templates', requireTheatreMember, templateRoutes())
  return router
}
