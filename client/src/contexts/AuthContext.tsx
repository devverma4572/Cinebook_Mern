import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { authService } from '../services/authService'
import { ApiError } from '../lib/apiClient'
import type { Session, User } from '../types/auth'

type Result = { error: Error | null; user?: User }
interface AuthContextType {
  user: User | null
  loading: boolean
  restoreError: string | null
  signUp: (name: string, email: string, password: string) => Promise<Result>
  signIn: (email: string, password: string) => Promise<Result>
  signOut: () => Promise<Result>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)
const failure = (error: unknown) => ({
  error:
    error instanceof ApiError
      ? error
      : new Error('Cannot reach CineBook. Please try again.'),
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [restoreError, setRestoreError] = useState<string | null>(null)
  const revision = useRef(0)

  useEffect(() => {
    // A pending reload must never replace a more recent login or logout.
    let active = true
    const current = ++revision.current
    authService
      .me()
      .then((data) => {
        if (active && revision.current === current) setSession(data)
      })
      .catch((error) => {
        if (active && revision.current === current && error.status !== 401) {
          setRestoreError(failure(error).error.message)
        }
      })
      .finally(() => {
        if (active && revision.current === current) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!session) return
    const expire = () => setSession(null)
    const timeout = window.setTimeout(
      expire,
      Math.max(0, session.expiresAt - Date.now()),
    )
    const channel = new BroadcastChannel('cinebook-auth')
    channel.onmessage = () =>
      setSession((previous) => (previous === session ? null : previous))
    return () => {
      window.clearTimeout(timeout)
      channel.close()
    }
  }, [session])

  function changeSession(value: Session | null) {
    revision.current++
    setLoading(false)
    setRestoreError(null)
    setSession(value)
    const channel = new BroadcastChannel('cinebook-auth')
    channel.postMessage('changed')
    channel.close()
  }

  const value: AuthContextType = {
    user: session?.user ?? null,
    loading,
    restoreError,
    async signUp(name, email, password) {
      try {
        await authService.register(name, email, password)
        return { error: null }
      } catch (error) {
        return failure(error)
      }
    },
    async signIn(email, password) {
      try {
        const data = await authService.login(email, password)
        changeSession(data)
        return { error: null, user: data.user }
      } catch (error) {
        return failure(error)
      }
    },
    async signOut() {
      try {
        await authService.logout()
        changeSession(null)
        return { error: null }
      } catch (error) {
        return failure(error)
      }
    },
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('AuthProvider is missing')
  return value
}
