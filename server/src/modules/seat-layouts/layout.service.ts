import mongoose from 'mongoose'
import { Auditorium } from '../auditoriums/auditorium.model.js'
import { SeatLayout, SeatLayoutTemplate } from './layout.model.js'
import { checkCapacity, type Layout } from './layout.validation.js'
import { HttpError } from '../../utils/errors.js'

export async function save(
  theatre: string,
  auditorium: string,
  user: string,
  revision: number,
  config: Layout,
) {
  return mongoose.connection.transaction(async (session) => {
    // Serialize resize, deactivation and concurrent saves on the auditorium.
    const screen = await Auditorium.findOneAndUpdate(
      { _id: auditorium, theatre, status: 'active', layoutRevision: revision },
      { $inc: { layoutRevision: 1, __v: 1 } },
      { session, new: true },
    )
    if (!screen)
      throw new HttpError(409, 'Auditorium changed. Reload before saving.')
    checkCapacity(config, screen)
    return SeatLayout.findOneAndUpdate(
      { theatre, auditorium, revision },
      { $set: { config, revision: revision + 1, updatedBy: user } },
      { session, new: true, upsert: revision === 0, runValidators: true },
    ).orFail(() => new HttpError(409, 'Layout revision conflict'))
  })
}
export async function templateFor(theatre: string, id: string) {
  const item = await SeatLayoutTemplate.findOne({ _id: id, theatre })
  if (!item) throw new HttpError(404, 'Template unavailable')
  return item
}
