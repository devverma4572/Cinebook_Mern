import { apiClient } from '../lib/apiClient'
import type { Session, User } from '../types/auth'

export const authService = {
  register: (name: string, email: string, password: string) =>
    apiClient<{ user: User }>('/auth/register', { name, email, password }),
  login: (email: string, password: string) =>
    apiClient<Session>('/auth/login', { email, password }),
  logout: () => apiClient<null>('/auth/logout', {}),
  me: () => apiClient<Session>('/auth/me'),
}
