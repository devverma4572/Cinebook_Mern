import express from 'express'
import { z } from 'zod'
import { objectId } from '../theatres/theatre.validation.js'
import { layout, checkCapacity, name } from './layout.validation.js'
import { SeatLayout, SeatLayoutTemplate } from './layout.model.js'
import { save, templateFor } from './layout.service.js'
import { HttpError } from '../../utils/errors.js'

const large = express.json({ limit: '2mb' })
const small = express.json({ limit: '16kb' })
export function layoutRoutes() {
  const router = express.Router()
  router.use((_req, res, next) => {
    if (res.locals.auditorium.status !== 'active')
      throw new HttpError(409, 'Auditorium inactive')
    next()
  })
  router.get('/layout', async (_req, res) => {
    const { _id: auditorium, theatre } = res.locals.auditorium
    res.json({ data: await SeatLayout.findOne({ theatre, auditorium }) })
  })
  router.put('/layout', large, async (req, res) => {
    const { revision, config } = z
      .strictObject({ revision: z.int().nonnegative(), config: layout })
      .parse(req.body)
    const { id, theatre } = res.locals.auditorium
    res.json({
      data: await save(theatre, id, res.locals.user.id, revision, config),
    })
  })
  router.post('/apply-template', small, async (req, res) => {
    const { templateId } = z
      .strictObject({ templateId: objectId })
      .parse(req.body)
    const screen = res.locals.auditorium
    const template = await templateFor(screen.theatre, templateId)
    const config = layout.parse(template.config)
    checkCapacity(config, screen)
    // Applying returns a draft. Only Save Layout commits the revision.
    res.json({ data: config })
  })
  return router
}
export function templateRoutes() {
  const router = express.Router()
  router.get('/', async (_req, res) => {
    res.json({
      data: await SeatLayoutTemplate.find({
        theatre: res.locals.membership.theatre,
      }).sort({ updatedAt: -1 }),
    })
  })
  router.post('/', large, async (req, res) => {
    const data = z
      .strictObject({
        name,
        description: z.string().trim().max(500).optional(),
        config: layout,
      })
      .parse(req.body)
    res
      .status(201)
      .json({
        data: await SeatLayoutTemplate.create({
          ...data,
          theatre: res.locals.membership.theatre,
          createdBy: res.locals.user.id,
        }),
      })
  })
  router.patch('/:templateId', small, async (req, res) => {
    const item = await templateFor(
      res.locals.membership.theatre,
      objectId.parse(req.params.templateId),
    )
    item.name = z.strictObject({ name }).parse(req.body).name
    res.json({ data: await item.save() })
  })
  router.delete('/:templateId', small, async (req, res) => {
    const item = await templateFor(
      res.locals.membership.theatre,
      objectId.parse(req.params.templateId),
    )
    await item.deleteOne()
    res.json({ data: null })
  })
  return router
}
