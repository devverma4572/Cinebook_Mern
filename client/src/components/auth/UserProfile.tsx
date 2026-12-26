import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  UserRound,
  Mail,
  CalendarDays,
  Building2,
  ShieldCheck,
  LogOut,
  LoaderCircle,
} from 'lucide-react'

import { useAuth } from '../../contexts/AuthContext'
import { useTheatre } from '../../contexts/TheatreContext'

export default function UserProfile() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const { all, loading, error: loadError } = useTheatre()
  const memberships = all.map((t) => ({
    id: t.membershipId,
    role: t.role,
    status: t.membershipStatus,
    theatres: t,
  }))
  const fullName = user?.name
  const [loggingOut, setLoggingOut] = useState(false)
  const [error, setError] = useState('')
  const handleLogout = async () => {
    setLoggingOut(true)
    setError('')

    const { error } = await signOut()

    setLoggingOut(false)

    if (error) {
      setError(error.message)
      return
    }

    navigate('/login', { replace: true })
  }

  const activeMemberships = memberships.filter(
    (membership) => membership.status === 'active',
  ).length

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-cine-muted gap-2">
        <LoaderCircle className="animate-spin" size={18} />
        Loading your account...
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto space-y-7 pb-10">
      {/* Page heading */}
      <div>
        <p className="text-xs text-cine-muted mb-2">Account / My Profile</p>

        <h1 className="text-2xl font-bold">My Profile</h1>

        <p className="text-sm text-cine-muted mt-2">
          Manage your personal information and theatre memberships.
        </p>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {loadError && <p role="alert">{loadError}</p>}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_280px] gap-6">
        {/* Main content */}
        <div className="space-y-6">
          {/* Profile header */}
          <section className="bg-cine-card border border-cine-border rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <div className="w-20 h-20 shrink-0 rounded-full bg-[#30303A] border border-cine-border flex items-center justify-center">
                <UserRound size={34} className="text-cine-muted" />
              </div>

              <div className="flex-1 min-w-0">
                <h2 className="text-xl font-semibold">
                  {fullName || 'CineBook User'}
                </h2>

                <p className="text-sm text-cine-muted mt-1">
                  {user?.platformRole === 'platform_admin'
                    ? 'Platform Administrator'
                    : 'CineBook User'}
                </p>

                <p className="text-xs text-cine-muted mt-2">{user?.email}</p>
              </div>
            </div>
          </section>

          {/* Personal information */}
          <section className="bg-cine-card border border-cine-border rounded-xl p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-semibold">Personal Information</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <InfoItem
                icon={<UserRound size={17} />}
                label="Full Name"
                value={fullName || 'Not provided'}
              />

              <InfoItem
                icon={<Mail size={17} />}
                label="Email Address"
                value={user?.email || 'Not available'}
              />

              <InfoItem
                icon={<CalendarDays size={17} />}
                label="Account Created"
                value={
                  user?.createdAt
                    ? new Date(user.createdAt).toLocaleDateString()
                    : 'Not available'
                }
              />

              <InfoItem
                icon={<ShieldCheck size={17} />}
                label="Email Verification"
                value={'Unavailable'}
              />
            </div>
          </section>
          {/* Theatre memberships */}
          <section className="bg-cine-card border border-cine-border rounded-xl p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-semibold">My Theatres</h2>

                <p className="text-xs text-cine-muted mt-1">
                  Theatres associated with your account.
                </p>
              </div>

              <Building2 size={20} className="text-cine-muted" />
            </div>

            {memberships.length === 0 ? (
              <div className="border border-dashed border-cine-border rounded-lg p-8 text-center">
                <Building2 size={28} className="mx-auto text-cine-muted mb-3" />

                <p className="text-sm font-medium">No active memberships</p>

                <p className="text-xs text-cine-muted mt-2">
                  Register a theatre to get started.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {memberships.map((membership) => (
                  <div
                    key={membership.id}
                    className="border border-cine-border rounded-lg p-4 flex flex-col sm:flex-row sm:items-center gap-4"
                  >
                    <div className="w-11 h-11 rounded-lg bg-[#30303A] flex items-center justify-center shrink-0">
                      <Building2 size={20} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-medium">
                        {membership.theatres?.name || 'Unknown theatre'}
                      </h3>

                      <p className="text-xs text-cine-muted mt-1">
                        {membership.theatres?.locality
                          ? `${membership.theatres.locality}, `
                          : ''}
                        {membership.theatres?.city || 'Location unavailable'}
                      </p>

                      <p className="text-[10px] text-cine-muted mt-1">
                        Code: {membership.theatres?.theatre_code || 'N/A'}
                      </p>
                    </div>

                    <div className="sm:text-right">
                      <p className="text-xs capitalize font-medium">
                        {membership.role}
                      </p>

                      <span
                        className={`inline-block mt-2 text-[10px] px-2 py-1 rounded-full capitalize ${
                          membership.status === 'active'
                            ? 'bg-green-500/10 text-green-400'
                            : 'bg-yellow-500/10 text-yellow-400'
                        }`}
                      >
                        {membership.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          {/* Account overview */}
          <section className="bg-cine-card border border-cine-border rounded-xl p-5">
            <h2 className="font-semibold mb-5">Account Overview</h2>

            <div className="space-y-5">
              <StatItem
                label="Total Theatres"
                value={memberships.length.toString().padStart(2, '0')}
              />

              <StatItem
                label="Active Memberships"
                value={activeMemberships.toString().padStart(2, '0')}
              />

              <StatItem label="Account Status" value="Registered" />
            </div>
          </section>

          {/* Account security */}
          <section className="bg-cine-card border border-cine-border rounded-xl p-5">
            <div className="flex items-center gap-2 mb-5">
              <ShieldCheck size={18} className="text-[#F50046]" />
              <h2 className="font-semibold">Account Security</h2>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-xs text-cine-muted">Email verification</p>
                <p className="text-sm mt-1">Unavailable</p>
              </div>

              <div>
                <p className="text-xs text-cine-muted">Last sign in</p>
                <p className="text-sm mt-1">
                  {user?.lastSignInAt
                    ? new Date(user.lastSignInAt).toLocaleString()
                    : 'Not available'}
                </p>
              </div>
            </div>
          </section>

          {/* Logout */}
          <section className="bg-cine-card border border-cine-border rounded-xl p-5">
            <h2 className="font-semibold mb-2">Sign Out</h2>

            <p className="text-xs text-cine-muted mb-5">
              Sign out of your CineBook Theatre Workspace on this device.
            </p>

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="w-full flex items-center justify-center gap-2 border border-red-500/30 text-red-400 hover:bg-red-500/10 rounded-lg px-4 py-3 text-sm transition-colors disabled:opacity-50"
            >
              <LogOut size={16} />
              {loggingOut ? 'Signing out...' : 'Logout'}
            </button>
          </section>
        </div>
      </div>
    </div>
  )
}

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="text-cine-muted mt-1">{icon}</div>

      <div>
        <p className="text-xs text-cine-muted">{label}</p>

        <p className="text-sm font-medium mt-1 break-all">{value}</p>
      </div>
    </div>
  )
}

function StatItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-xs text-cine-muted">{label}</p>

      <p className="text-sm font-semibold">{value}</p>
    </div>
  )
}
