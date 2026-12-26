import 'dotenv/config'
import { parseConfig } from '../config/env.js'
import { connect, disconnect } from '../config/database.js'
import { User } from '../modules/users/user.model.js'
import { z } from 'zod'
const [email, confirm] = process.argv.slice(2)
if (confirm !== '--confirm' || !z.email().safeParse(email).success)
  throw new Error('Pass an existing account email and --confirm')
try {
  await connect(parseConfig(process.env).MONGODB_URI)
  const user = await User.findOneAndUpdate(
    { email: email.toLowerCase(), status: 'active' },
    { platformRole: 'platform_admin' },
  )
  if (!user) throw new Error()
  console.info('Platform administrator granted')
} catch {
  console.error('Provisioning failed. Check configuration and active account.')
  process.exitCode = 1
} finally {
  await disconnect()
}
