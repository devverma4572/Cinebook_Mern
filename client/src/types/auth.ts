export interface User {
  id: string
  name: string
  email: string
  platformRole: 'user' | 'platform_admin'
  createdAt: string
  lastSignInAt?: string
}

export interface Session {
  user: User
  expiresAt: number
}
