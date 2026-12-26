import { z } from 'zod'

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']),
    PORT: z.coerce.number().int().min(1).max(65535),
    MONGODB_URI: z
      .string()
      .regex(/^mongodb(?:\+srv)?:\/\/[^\s/]+\/[^\s/?]+(?:\?\S*)?$/),
    JWT_SECRET: z.string().trim().min(32),
    JWT_EXPIRES_IN: z
      .string()
      .regex(/^[1-9]\d{0,3}[smhd]$/)
      .transform((value) => {
        const unit = value.slice(-1) as 's' | 'm' | 'h' | 'd'
        return (
          Number(value.slice(0, -1)) * { s: 1, m: 60, h: 3600, d: 86400 }[unit]
        )
      })
      .pipe(z.number().max(604800)),
    FRONTEND_ORIGIN: z
      .url()
      .refine(
        (value) =>
          /^https?:/.test(value) &&
          URL.canParse(value) &&
          new URL(value).origin === value,
      ),
  })
  .refine(
    (env) =>
      env.NODE_ENV !== 'production' ||
      env.FRONTEND_ORIGIN.startsWith('https://'),
    { path: ['FRONTEND_ORIGIN'] },
  )
  .refine(
    (env) =>
      env.NODE_ENV !== 'test' ||
      /^mongodb:\/\/127\.0\.0\.1:\d+\/cinebook_test(?:\?replicaSet=[\w-]+)?$/.test(
        env.MONGODB_URI,
      ),
    { path: ['MONGODB_URI'] },
  )

export type Config = z.infer<typeof schema>

export function parseConfig(input: unknown) {
  const result = schema.safeParse(input)
  if (!result.success)
    throw new Error(
      'Invalid configuration: ' +
        result.error.issues.map((issue) => issue.path.join('.')).join(', '),
    )
  return result.data
}
