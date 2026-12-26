import mongoose from 'mongoose'
import type { z } from 'zod'
import { Theatre, TheatreMember } from './theatre.model.js'
import type { registration, review, update } from './theatre.validation.js'
import { HttpError } from '../../utils/errors.js'

function fields(data: z.infer<typeof update>) {
  return data.name
    ? {
        ...data,
        slug: data.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, ''),
      }
    : data
}
export async function register(
  user: string,
  input: z.infer<typeof registration>,
) {
  return mongoose.connection.transaction(async (session) => {
    const theatre = new Theatre({ ...fields(input), owner: user })
    await theatre.save({ session })
    await new TheatreMember({ user, theatre: theatre._id, role: 'owner' }).save(
      { session },
    )
    return theatre.toObject()
  })
}
export async function memberships(user: string) {
  const records = await TheatreMember.find({ user, status: 'active' })
    .sort({ createdAt: -1 })
    .lean()
  const theatres = await Theatre.find({
    _id: { $in: records.map((r) => r.theatre) },
  }).lean()
  const byId = new Map(theatres.map((t) => [String(t._id), t]))
  return records.flatMap((m) => {
    const theatre = byId.get(String(m.theatre))
    return theatre
      ? [
          {
            ...theatre,
            role: m.role,
            membershipId: m._id,
            membershipStatus: m.status,
          },
        ]
      : []
  })
}
export async function getTheatre(user: string, id: string) {
  const member = await TheatreMember.findOne({
    user,
    theatre: id,
    status: 'active',
  })
  if (!member) throw new HttpError(403, 'Access denied')
  const theatre = await Theatre.findById(id).lean()
  if (!theatre) throw new HttpError(404, 'Theatre unavailable')
  return { ...theatre, role: member.role }
}
export async function edit(id: string, data: z.infer<typeof update>) {
  const updated = await Theatre.findOneAndUpdate(
    { _id: id, approvalStatus: 'approved', status: 'active' },
    { $set: fields(data) },
    { new: true, runValidators: true },
  )
  if (!updated) throw new HttpError(409, 'Theatre unavailable')
  return updated
}
export async function decide(
  user: string,
  id: string,
  data: z.infer<typeof review>,
) {
  const theatre = await Theatre.findOneAndUpdate(
    { _id: id, owner: { $ne: user }, approvalStatus: 'pending' },
    { $set: { ...data, reviewedAt: new Date(), reviewedBy: user } },
    { new: true },
  )
  if (!theatre) throw new HttpError(409, 'Registration unavailable for review')
  return theatre
}
export async function changeStatus(
  user: string,
  admin: boolean,
  id: string,
  status: string,
) {
  if (
    !admin &&
    !(await TheatreMember.exists({
      user,
      theatre: id,
      role: 'owner',
      status: 'active',
    }))
  )
    throw new HttpError(403, 'Access denied')
  const theatre = await Theatre.findOneAndUpdate(
    { _id: id, approvalStatus: 'approved', ...(!admin ? { owner: user } : {}) },
    { status },
    { new: true, runValidators: true },
  )
  if (!theatre) throw new HttpError(403, 'Theatre unavailable')
  return theatre
}
