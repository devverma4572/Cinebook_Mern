import { z } from 'zod'
import { HttpError } from '../../utils/errors.js'
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/)
export const name = z.string().trim().min(1).max(80)
const pricePaise = z.int().min(0).max(100000000)
const category = z.strictObject({
  id,
  name,
  color: z.string().regex(/^#[\da-f]{6}$/i),
  pricePaise,
})
const label = z.string().trim().min(1).max(15)
const seat = z.strictObject({
  id,
  row: label,
  number: z.int().min(1).max(40),
  categoryId: id,
  status: z.enum(['available', 'blocked']),
  pricePaise,
  categoryOverride: z.boolean().optional(),
  priceOverride: z.boolean().optional(),
})
const row = z.strictObject({
  id,
  label,
  categoryId: id,
  aislesAfter: z.array(z.int().positive()).max(39),
  seats: z.array(seat).min(1).max(40),
})
const section = z.strictObject({ id, name, rows: z.array(row).min(1).max(50) })
export const layout = z
  .strictObject({
    version: z.literal(1),
    categories: z.array(category).min(1).max(100),
    sections: z.array(section).min(1).max(50),
  })
  .refine((config) => {
    const rows = config.sections.flatMap((s) => s.rows)
    const categories = new Set(config.categories.map((c) => c.id))
    const ids = [
      ...config.categories,
      ...config.sections,
      ...rows,
      ...rows.flatMap((r) => r.seats),
    ].map((x) => x.id)
    return (
      rows.length <= 50 &&
      new Set(ids).size === ids.length &&
      new Set(rows.map((r) => r.label.toUpperCase())).size === rows.length &&
      rows.every(
        (r) =>
          categories.has(r.categoryId) &&
          new Set(r.aislesAfter).size === r.aislesAfter.length &&
          r.aislesAfter.every((n) => n < r.seats.length) &&
          r.seats.every(
            (s, i) =>
              s.row === r.label &&
              s.number === i + 1 &&
              categories.has(s.categoryId),
          ),
      )
    )
  })
export type Layout = z.infer<typeof layout>
export function checkCapacity(config: Layout, audi: { seatCapacity: number }) {
  const count = config.sections
    .flatMap((s) => s.rows)
    .reduce((n, r) => n + r.seats.length, 0)
  if (count > audi.seatCapacity)
    throw new HttpError(400, 'Layout exceeds auditorium capacity')
}
