import express from 'express'
import { Auditorium, auditoriumInput, dimensions } from './auditorium.model.js'
import { status, objectId } from '../theatres/theatre.validation.js'
import { layoutRoutes } from '../seat-layouts/layout.routes.js'
import { HttpError } from '../../utils/errors.js'

export function auditoriumRoutes() {
  const router = express.Router({ mergeParams: true })
  const json = express.json({ limit: '16kb' })
  router.get('/', async (_req, res) => {
    const theatre = res.locals.membership.theatre
    res.json({
      data: await Auditorium.find({ theatre }).sort({
        sortOrder: 1,
        createdAt: 1,
      }),
    })
  })
  router.post('/', json, async (req, res) => {
    const theatre = res.locals.membership.theatre
    const input = auditoriumInput.refine(dimensions).parse(req.body)
    const sortOrder =
      input.sortOrder ?? (await Auditorium.countDocuments({ theatre }))
    res
      .status(201)
      .json({ data: await Auditorium.create({ ...input, theatre, sortOrder }) })
  })
  router.use('/:auditoriumId', async (req, res, next) => {
    const record = await Auditorium.findOne({
      _id: objectId.parse(req.params.auditoriumId),
      theatre: res.locals.membership.theatre,
    })
    if (!record) throw new HttpError(404, 'Auditorium unavailable')
    res.locals.auditorium = record
    next()
  })
  router.get('/:auditoriumId', (_req, res) => {
    res.json({ data: res.locals.auditorium })
  })
  router.patch('/:auditoriumId/status', json, async (req, res) => {
    const record = res.locals.auditorium
    record.status = status.parse(req.body).status
    res.json({ data: await record.save() })
  })
  router.patch('/:auditoriumId', json, async (req, res) => {
    const record = res.locals.auditorium
    const changes = auditoriumInput
      .partial()
      .refine((x) => Object.keys(x).length > 0)
      .parse(req.body)
    if (
      record.layoutRevision &&
      (['rowsCount', 'seatsPerRow', 'seatCapacity'] as const).some(
        (k) => changes[k] !== undefined && changes[k] !== record[k],
      )
    )
      throw new HttpError(409, 'Cannot resize a saved layout')
    record.set(changes)
    if (!dimensions(record))
      throw new HttpError(400, 'Capacity must equal rows times seats per row')
    res.json({ data: await record.save() })
  })
  router.use('/:auditoriumId', layoutRoutes())
  return router
}
