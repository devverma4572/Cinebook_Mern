import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'

export default function ProtectedRoute({ admin = false }: { admin?: boolean }) {
  const { user, loading, restoreError } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen bg-cine-bg flex items-center justify-center">
        <p className="text-cine-muted text-sm">Checking authentication...</p>
      </div>
    )
  }

  if (restoreError)
    return (
      <div role="alert" className="p-8">
        {restoreError}{' '}
        <button onClick={() => window.location.reload()}>Retry</button>
      </div>
    )

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (admin && user.platformRole !== 'platform_admin')
    return <Navigate to="/theatres" replace />

  return <Outlet />
}
