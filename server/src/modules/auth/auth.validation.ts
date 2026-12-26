import { z } from 'zod'

export const loginInput = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z
    .string()
    .min(8)
    .refine((value) => Buffer.byteLength(value) <= 72),
})
export const registerInput = loginInput.extend({
  name: z.string().trim().min(1).max(100),
})
