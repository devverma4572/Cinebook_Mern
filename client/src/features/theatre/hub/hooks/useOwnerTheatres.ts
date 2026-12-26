import { useTheatre } from '../../../../contexts/TheatreContext'
import { useAuth } from '../../../../contexts/AuthContext'
export function useOwnerTheatres() {
  const { all, loading, error, refreshTheatres } = useTheatre()
  const { user } = useAuth()
  return {
    theatres: all,
    profile: user
      ? { id: user.id, full_name: user.name, avatar_url: null }
      : null,
    loading,
    error,
    refreshTheatres,
  }
}
