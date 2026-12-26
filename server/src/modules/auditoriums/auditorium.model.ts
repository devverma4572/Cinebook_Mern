import { Schema, model } from 'mongoose'
import { z } from 'zod'
export const auditoriumInput = z.strictObject({
  name: z.string().trim().min(1).max(100),
  projection: z.string().trim().min(1).max(80),
  soundSystem: z.string().trim().min(1).max(80),
  rowsCount: z.int().min(1).max(50),
  seatsPerRow: z.int().min(1).max(40),
  seatCapacity: z.int().min(1).max(2000),
  sortOrder: z.int().min(0).max(100000).optional(),
})
export const dimensions = (x: z.infer<typeof auditoriumInput>) =>
  x.seatCapacity === x.rowsCount * x.seatsPerRow
const schema = new Schema(
  {
    theatre: { type: Schema.Types.ObjectId, ref: 'Theatre', required: true },
    name: { type: String, required: true },
    projection: { type: String, required: true },
    soundSystem: { type: String, required: true },
    seatCapacity: { type: Number, required: true },
    rowsCount: { type: Number, required: true },
    seatsPerRow: { type: Number, required: true },
    sortOrder: { type: Number, default: 0 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    layoutRevision: { type: Number, default: 0 },
  },
  { timestamps: true, optimisticConcurrency: true },
)
schema.index(
  { theatre: 1, name: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } },
)
export const Auditorium = model('Auditorium', schema)
