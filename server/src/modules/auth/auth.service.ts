import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { randomBytes } from 'node:crypto'
import type { z } from 'zod'
import type { Config } from '../../config/env.js'
import { HttpError } from '../../utils/errors.js'
import { User } from '../users/user.model.js'
import type { loginInput, registerInput } from './auth.validation.js'

export function publicUser(user: InstanceType<typeof User>) {
  const { name, email, platformRole, createdAt, lastSignInAt } = user
  return {
    id: user._id.toString(),
    name,
    email,
    platformRole,
    createdAt,
    lastSignInAt,
  }
}

export async function register({
  name,
  email,
  password,
}: z.infer<typeof registerInput>) {
  const passwordHash = await bcrypt.hash(password, 12)
  try {
    return publicUser(await User.create({ name, email, passwordHash }))
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 11000)
      throw new HttpError(409, 'Email already registered')
    throw error
  }
}

// Always compare a hash, including when the address is unknown.
const dummyHash = bcrypt.hash(randomBytes(32).toString('hex'), 12)
export async function login(
  { email, password }: z.infer<typeof loginInput>,
  config: Config,
) {
  const user = await User.findOne({ email }).select('+passwordHash')
  const matches = await bcrypt.compare(
    password,
    user?.passwordHash ?? (await dummyHash),
  )
  if (!matches || !user || user.status !== 'active')
    throw new HttpError(401, 'Invalid email or password')
  user.lastSignInAt = new Date()
  await user.save()
  const token = jwt.sign({}, config.JWT_SECRET, {
    subject: user._id.toString(),
    issuer: 'cinebook',
    algorithm: 'HS256',
    expiresIn: config.JWT_EXPIRES_IN,
  })
  return { token, user: publicUser(user) }
}
