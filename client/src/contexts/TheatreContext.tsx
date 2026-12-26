import {
  createContext,
  useContext,
  useCallback,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from 'react'
import { useAuth } from './AuthContext'
import { theatreService } from '../services/theatreService'
import type { Theatre } from '../features/theatre/hub/types'
export type { Theatre } from '../features/theatre/hub/types'

interface State {
  all: Theatre[]
  theatres: Theatre[]
  selectedTheatre: Theatre | null
  loading: boolean
  error: string | null
  selectTheatre: (id: string) => void
  refreshTheatres: () => Promise<void>
}
const Context = createContext<State | null>(null)
export function TheatreProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  return (
    <Scope key={user?.id ?? 'guest'} id={user?.id}>
      {children}
    </Scope>
  )
}
function Scope({ id, children }: { id?: string; children: ReactNode }) {
  const key = 'cinebook:selected-theatre:' + id
  const [all, setAll] = useState<Theatre[]>([])
  const [selection, setSelection] = useState(() => localStorage.getItem(key))
  const [loading, setLoading] = useState(!!id)
  const [error, setError] = useState<string | null>(null)
  const generation = useRef(0)
  const refreshTheatres = useCallback(async () => {
    if (!id) return
    const current = ++generation.current
    try {
      const records = await theatreService.list()
      if (current === generation.current) {
        setAll(records)
        setError(null)
      }
    } catch (e) {
      if (current === generation.current) {
        setAll([])
        setError(e instanceof Error ? e.message : 'Could not load theatres')
      }
    } finally {
      if (current === generation.current) setLoading(false)
    }
  }, [id])
  useEffect(() => {
    void refreshTheatres()
    const focus = () => void refreshTheatres()
    window.addEventListener('focus', focus)
    return () => window.removeEventListener('focus', focus)
  }, [refreshTheatres])
  const theatres = all.filter(
    (t) => t.approval_status === 'approved' && t.status === 'active',
  )
  const selectedTheatre =
    theatres.find((t) => t.id === selection) ?? theatres[0] ?? null
  function selectTheatre(value: string) {
    if (theatres.some((t) => t.id === value)) {
      setSelection(value)
      localStorage.setItem(key, value)
    }
  }
  return (
    <Context.Provider
      value={{
        all,
        theatres,
        selectedTheatre,
        loading,
        error,
        selectTheatre,
        refreshTheatres,
      }}
    >
      {children}
    </Context.Provider>
  )
}
// Legacy screens must never submit MongoDB IDs as Supabase foreign keys.
export function LegacyTheatreScope({ children }: { children: ReactNode }) {
  const state = useTheatre()
  return (
    <Context.Provider
      value={{ ...state, selectedTheatre: null, theatres: [], all: [] }}
    >
      {children}
    </Context.Provider>
  )
}
export function useTheatre() {
  const state = useContext(Context)
  if (!state) throw new Error('Missing TheatreProvider')
  return state
}
