import { z } from 'zod'
export const objectId = z.string().regex(/^[a-f\d]{24}$/i)
export const status = z.strictObject({ status: z.enum(['active', 'inactive']) })
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
export const registration = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/[a-z0-9]/i),
  theatreCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{1,40}$/),
  address: z.string().trim().min(1).max(500),
  city: z.string().trim().min(1).max(100),
  locality: z.string().trim().max(120).optional(),
  contactNumber: z.string().trim().max(30).optional(),
  supportEmail: z.union([z.email(), z.literal('')]).optional(),
  about: z.string().trim().max(2500).optional(),
  amenities: z.array(z.string().trim().min(1).max(80)).max(40).optional(),
  operatingHours: z
    .strictObject({ opening: time, closing: time })
    .refine((x) => x.opening !== x.closing)
    .optional(),
})
export const update = registration
  .partial()
  .refine((x) => Object.keys(x).length > 0)
export const review = z.discriminatedUnion('approvalStatus', [
  z.strictObject({ approvalStatus: z.literal('approved') }),
  z.strictObject({
    approvalStatus: z.literal('rejected'),
    rejectionReason: z.string().trim().min(1).max(1000),
  }),
])
