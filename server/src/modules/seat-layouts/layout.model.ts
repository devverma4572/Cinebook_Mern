import { Schema, model } from 'mongoose'
import { layout, type Layout } from './layout.validation.js'
// The nested editor payload is validated as one immutable unit by the same strict schema as the API.
const shared = {
  theatre: { type: Schema.Types.ObjectId, ref: 'Theatre', required: true },
  config: {
    type: Schema.Types.Mixed,
    required: true,
    validate: (value: Layout) => layout.safeParse(value).success,
  },
}
const current = new Schema(
  {
    ...shared,
    auditorium: {
      type: Schema.Types.ObjectId,
      ref: 'Auditorium',
      required: true,
      unique: true,
    },
    revision: { type: Number, required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
)
const template = new Schema(
  {
    ...shared,
    name: { type: String, required: true },
    description: String,
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
)
template.index({ theatre: 1, name: 1 }, { unique: true })
export const SeatLayout = model('SeatLayout', current)
export const SeatLayoutTemplate = model('SeatLayoutTemplate', template)
