import { useTheatre, LegacyTheatreScope } from '../../contexts/TheatreContext'
import { useLocation, Navigate } from 'react-router-dom'

import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

export default function DashboardLayout() {
  const { selectedTheatre, loading, error } = useTheatre()
  const { pathname } = useLocation()
  if (pathname !== '/account') {
    if (loading) return <p className="p-6">Loading theatres...</p>
    if (error || !selectedTheatre) return <Navigate to="/theatres" replace />
  }
  return (
    <div className="min-h-screen bg-cine-bg flex">
      <Sidebar />

      <div className="flex-1 min-w-0 flex flex-col">
        <Topbar />

        <main className="flex-1 p-6 md:p-8 overflow-y-auto">
          {['/movies', '/shows'].includes(pathname) ? (
            <LegacyTheatreScope>
              <p className="text-amber-300 mb-4">
                Movie and show data are unavailable for MERN theatres until
                migration.
              </p>
              <Outlet />
            </LegacyTheatreScope>
          ) : (
            <Outlet key={selectedTheatre?.id} />
          )}
        </main>
      </div>
    </div>
  )
}
