import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import {
  Plus, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, X, Clock, Film,
  AlertTriangle, CalendarRange, LoaderCircle, Hourglass, Clapperboard,
} from 'lucide-react'
import { legacyClient } from '../../../lib/supabaseClient'
import { useTheatre } from '../../../contexts/TheatreContext'

interface Screen {
  id: string
  name: string
  format: string
  capacity: number
}
interface TheatreMovie {
  id: string
  title: string
  runtime: number | null
  languages: string[]
  formats: string[]
}
interface Show {
  id: string
  screenId: string
  movieId: string
  movie: string
  date: string
  startTime: string
  duration: number
  buffer: number
  status: string
}
interface SeatCategory {
  id: string
  name: string
  color: string
  price: number
}
interface LayoutConfig {
  categories?: SeatCategory[]
}
interface LocationState {
  selectedScreenId?: string
}

const START_HOUR = 10
const END_HOUR = 22
const TURNAROUND_MINUTES = 20
const timeToMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}
const minutesToTime = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`
}
const formatTime = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number)
  const suffix = hours >= 12 ? 'PM' : 'AM'
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${suffix}`
}
const localDateString = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const dateFromTimestamp = (value: string) => {
  const date = new Date(value)
  return localDateString(date)
}
const timeFromTimestamp = (value: string) => {
  const date = new Date(value)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}
const formatDate = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'long', year: 'numeric',
  })

function overlaps(first: Show, second: Show) {
  if (first.screenId !== second.screenId || first.date !== second.date) return false
  const firstStart = timeToMinutes(first.startTime)
  const secondStart = timeToMinutes(second.startTime)
  return (
    firstStart < secondStart + second.duration + second.buffer &&
    firstStart + first.duration + first.buffer > secondStart
  )
}

export default function ShowsScheduling() {
  const { selectedTheatre } = useTheatre()
  const location = useLocation()
  const routeState = (location.state ?? {}) as LocationState

  const [screens, setScreens] = useState<Screen[]>([])
  const [movies, setMovies] = useState<TheatreMovie[]>([])
  const [shows, setShows] = useState<Show[]>([])
  const [selectedDate, setSelectedDate] = useState(localDateString())
  const [selectedScreen, setSelectedScreen] = useState('all')
  const [showFilter, setShowFilter] = useState<'all' | 'published' | 'draft'>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [weeklyOpen, setWeeklyOpen] = useState(false)
  const [movieId, setMovieId] = useState('')
  const [screenId, setScreenId] = useState(routeState.selectedScreenId ?? '')
  const [screenLocked, setScreenLocked] = useState(Boolean(routeState.selectedScreenId))
  const [startTime, setStartTime] = useState('10:00')
  const [formError, setFormError] = useState('')
  const [pageError, setPageError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const loadData = useCallback(async () => {
    if (!selectedTheatre?.id) {
      setScreens([])
      setMovies([])
      setShows([])
      setLoading(false)
      return
    }
    setLoading(true)
    setPageError('')

    const [screenResult, movieResult, showResult] = await Promise.all([
      legacyClient()
        .from('screens')
        .select('id,name,projection,sound_system,seat_capacity')
        .eq('theatre_id', selectedTheatre.id)
        .eq('status', 'active')
        .order('sort_order', { ascending: true }),
      legacyClient()
        .from('theatre_movies')
        .select('id,languages,formats,movie:movies!inner(id,title,runtime)')
        .eq('theatre_id', selectedTheatre.id),
      legacyClient()
        .from('shows')
        .select(`
          id,screen_id,theatre_movie_id,start_at,end_at,duration_minutes,buffer_minutes,status,
          screen:screens!inner(name),
          theatre_movie:theatre_movies!inner(movie:movies!inner(title))
        `)
        .eq('theatre_id', selectedTheatre.id),
    ])

    const firstError = screenResult.error || movieResult.error || showResult.error
    if (firstError) {
      setPageError(firstError.message)
      setLoading(false)
      return
    }

    setScreens((screenResult.data ?? []).map((row: any) => ({
      id: row.id,
      name: row.name,
      format: row.projection || row.sound_system || 'Standard',
      capacity: row.seat_capacity ?? 0,
    })))

    setMovies((movieResult.data ?? []).map((row: any) => {
      const movie = Array.isArray(row.movie) ? row.movie[0] : row.movie
      return {
        id: row.id,
        title: movie?.title ?? 'Untitled movie',
        runtime: movie?.runtime ?? null,
        languages: row.languages ?? [],
        formats: row.formats ?? [],
      }
    }))

    setShows((showResult.data ?? []).map((row: any) => {
      const joinedMovie = Array.isArray(row.theatre_movie) ? row.theatre_movie[0] : row.theatre_movie
      const movie = Array.isArray(joinedMovie?.movie) ? joinedMovie.movie[0] : joinedMovie?.movie
      return {
        id: row.id,
        screenId: row.screen_id,
        movieId: row.theatre_movie_id,
        movie: movie?.title ?? 'Movie',
        date: dateFromTimestamp(row.start_at),
        startTime: timeFromTimestamp(row.start_at),
        duration: row.duration_minutes,
        buffer: row.buffer_minutes ?? TURNAROUND_MINUTES,
        status: row.status ?? 'draft',
      }
    }))
    setLoading(false)
  }, [selectedTheatre?.id])

  useEffect(() => { void loadData() }, [loadData])

  useEffect(() => {
    if (routeState.selectedScreenId) {
      setScreenId(routeState.selectedScreenId)
      setSelectedScreen(routeState.selectedScreenId)
      setScreenLocked(true)
      setMovieId(current => current || movies[0]?.id || '')
      setModalOpen(true)
    }
  }, [routeState.selectedScreenId, movies])

  const selectedMovie = movies.find(item => item.id === movieId) ?? null
  const dayShows = useMemo(() => shows.filter(show =>
    show.date === selectedDate &&
    (selectedScreen === 'all' || show.screenId === selectedScreen)
  ), [shows, selectedDate, selectedScreen])

  const filteredShows = useMemo(() => dayShows.filter(show =>
    showFilter === 'all' || show.status === showFilter
  ), [dayShows, showFilter])

  const publishedCount = dayShows.filter(show => show.status === 'published').length
  const draftCount = dayShows.filter(show => show.status !== 'published').length
  const now = new Date()
  const isToday = selectedDate === localDateString(now)
  const currentMinutes = now.getHours() * 60 + now.getMinutes()
  const showCurrentTime = isToday && currentMinutes >= START_HOUR * 60 && currentMinutes <= END_HOUR * 60

  const conflictIds = useMemo(() => {
    const ids = new Set<string>()
    shows.forEach((show, index) => {
      shows.slice(index + 1).forEach(other => {
        if (overlaps(show, other)) {
          ids.add(show.id)
          ids.add(other.id)
        }
      })
    })
    return ids
  }, [shows])

  const weeklyStats = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${selectedDate}T12:00:00`)
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7) + index)
    const dateString = localDateString(date)
    return {
      date: dateString,
      day: date.toLocaleDateString('en-IN', { weekday: 'short' }),
      number: date.getDate(),
      count: shows.filter(show => show.date === dateString).length,
    }
  }), [selectedDate, shows])

  const openModal = () => {
    setMovieId(movies[0]?.id ?? '')
    setScreenId(selectedScreen === 'all' ? (screens[0]?.id ?? '') : selectedScreen)
    setScreenLocked(false)
    setStartTime('10:00')
    setFormError('')
    setModalOpen(true)
  }

  const handleMovieChange = (id: string) => {
    setMovieId(id)
    setFormError('')
  }

  const handleAddShow = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')
    if (!selectedTheatre?.id) {
      setFormError('Select a theatre before scheduling a show.')
      return
    }
    if (!selectedMovie) {
      setFormError('Import a movie into this theatre catalogue before scheduling it.')
      return
    }
    if (!screenId || !screens.some(screen => screen.id === screenId)) {
      setFormError('Select an active auditorium.')
      return
    }
    const durationMinutes = Number(selectedMovie.runtime)
    if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
      setFormError('Runtime is missing for this movie. Add its runtime in Movie Management before scheduling it.')
      return
    }

    const startMinutes = timeToMinutes(startTime)
    const endMinutes = startMinutes + durationMinutes
    if (startMinutes < START_HOUR * 60 || endMinutes > END_HOUR * 60) {
      setFormError('The show must fit between 10:00 AM and 10:00 PM.')
      return
    }

    const candidate: Show = {
      id: 'new',
      screenId,
      movieId: selectedMovie.id,
      movie: selectedMovie.title,
      date: selectedDate,
      startTime,
      duration: durationMinutes,
      buffer: TURNAROUND_MINUTES,
      status: 'draft',
    }
    const conflict = shows.find(show => overlaps(candidate, show))
    if (conflict) {
      const conflictScreen = screens.find(screen => screen.id === conflict.screenId)
      setFormError(`Scheduling conflict on ${conflictScreen?.name ?? 'this auditorium'}. Allow at least 20 minutes between shows.`)
      return
    }

    const [year, month, day] = selectedDate.split('-').map(Number)
    const [hour, minute] = startTime.split(':').map(Number)
    const start = new Date(year, month - 1, day, hour, minute)
    const end = new Date(start.getTime() + durationMinutes * 60_000)

    setSaving(true)
    try {
      const { data: layout, error: layoutError } = await legacyClient()
        .from('screen_seat_layouts')
        .select('layout_config')
        .eq('theatre_id', selectedTheatre.id)
        .eq('screen_id', screenId)
        .maybeSingle()

      if (layoutError) throw layoutError

      const config = (layout?.layout_config ?? {}) as LayoutConfig
      const categories = Array.isArray(config.categories) ? config.categories : []
      if (!categories.length) {
        throw new Error('This auditorium has no saved seat categories. Save its seat layout before scheduling a show.')
      }

      const { data: createdShow, error: showError } = await legacyClient()
        .from('shows')
        .insert({
          theatre_id: selectedTheatre.id,
          screen_id: screenId,
          theatre_movie_id: selectedMovie.id,
          start_at: start.toISOString(),
          end_at: end.toISOString(),
          duration_minutes: durationMinutes,
          buffer_minutes: TURNAROUND_MINUTES,
          language: selectedMovie.languages[0] ?? 'English',
          format: selectedMovie.formats[0] ?? '2D',
          status: 'draft',
        })
        .select('id')
        .single()

      if (showError) throw showError

      const priceRows = categories.map(category => ({
        show_id: createdShow.id,
        category_id: category.id,
        category_name: category.name,
        category_color: category.color,
        price: Number(category.price) || 0,
      }))

      const { error: priceError } = await legacyClient()
        .from('show_seat_prices')
        .insert(priceRows)

      if (priceError) {
        setPageError(`The show was created as a draft, but category prices could not be saved: ${priceError.message}`)
      }

      await loadData()
      setSelectedScreen('all')
      setModalOpen(false)
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Unable to save this show.')
    } finally {
      setSaving(false)
    }
  }

  const getShowPosition = (show: Show) => {
    const start = timeToMinutes(show.startTime)
    const total = (END_HOUR - START_HOUR) * 60
    return {
      left: `${((start - START_HOUR * 60) / total) * 100}%`,
      width: `${(show.duration / total) * 100}%`,
      bufferWidth: `${(show.buffer / total) * 100}%`,
      endTime: minutesToTime(start + show.duration),
    }
  }

  const timelineHours = [10, 12, 14, 16, 18, 20, 22]
  const currentTimeLeft = `${((currentMinutes - START_HOUR * 60) / ((END_HOUR - START_HOUR) * 60)) * 100}%`

  return (
    <div className="space-y-6 text-white">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight">Shows &amp; Scheduling</h1>
          <p className="mt-1 text-[12px] text-cine-muted">Plan the day. Fill every screen.</p>
        </div>
        <button onClick={openModal} disabled={loading || !screens.length || !movies.length}
          className="inline-flex items-center gap-2 rounded-xl bg-cine-primary px-5 py-3 text-[12px] font-semibold shadow-lg shadow-cine-primary/10 transition-colors hover:bg-[#d90040] disabled:opacity-50">
          <Plus size={15} /> Schedule show
        </button>
      </div>

      {pageError && <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">{pageError}</div>}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-cine-border bg-cine-card py-16 text-xs text-cine-muted">
          <LoaderCircle size={16} className="animate-spin" /> Loading theatre schedule...
        </div>
      ) : !selectedTheatre?.id ? (
        <div className="rounded-xl border border-cine-border bg-cine-card py-14 text-center text-xs text-cine-muted">Select a theatre to manage its shows.</div>
      ) : (
        <>
          {(!screens.length || !movies.length) && (
            <div className="rounded-xl border border-cine-border bg-cine-card p-4 text-xs text-cine-muted">
              {!screens.length && <p>No active auditoriums found. Add an auditorium in Screens &amp; Seat Layout first.</p>}
              {!movies.length && <p className="mt-1">No movies are in this theatre catalogue. Import a movie from TMDB in Movie Management first.</p>}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-cine-border bg-cine-card px-5 py-4">
              <div className="flex items-center justify-between text-[11px] text-cine-muted"><span>Scheduled shows</span><CalendarDays size={16} /></div>
              <div className="mt-2 flex items-end gap-3"><span className="text-[28px] font-semibold leading-none">{dayShows.length}</span><span className="pb-0.5 text-[11px] text-cine-muted">{publishedCount} published · {draftCount} draft</span></div>
            </div>
            <div className="rounded-xl border border-cine-border bg-cine-card px-5 py-4">
              <div className="flex items-center justify-between text-[11px] text-cine-muted"><span>Active auditoriums</span><Clapperboard size={16} /></div>
              <div className="mt-2 flex items-end gap-3"><span className="text-[28px] font-semibold leading-none">{screens.length}</span><span className="pb-0.5 text-[11px] text-cine-muted">Active auditoriums</span></div>
            </div>
            <div className="rounded-xl border border-cine-border bg-cine-card px-5 py-4">
              <div className="flex items-center justify-between text-[11px] text-cine-muted"><span>Turnaround buffer</span><Hourglass size={16} className="text-amber-400" /></div>
              <div className="mt-2 flex items-end gap-3"><span className="text-[28px] font-semibold leading-none">{TURNAROUND_MINUTES} min</span><span className="pb-0.5 text-[11px] text-cine-muted">Reserved after credits</span></div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => setSelectedDate(date => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() - 1); return localDateString(d) })}
                aria-label="Previous day" className="grid h-11 w-11 place-items-center rounded-xl border border-cine-border bg-cine-card text-cine-muted hover:text-white"><ChevronLeft size={17} /></button>
              <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} aria-label="Schedule date"
                className="h-11 w-[190px] rounded-xl border border-cine-border bg-cine-card px-4 text-[12px] font-medium text-white outline-none focus:border-cine-primary [color-scheme:dark]" />
              <button onClick={() => setSelectedDate(date => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + 1); return localDateString(d) })}
                aria-label="Next day" className="grid h-11 w-11 place-items-center rounded-xl border border-cine-border bg-cine-card text-cine-muted hover:text-white"><ChevronRight size={17} /></button>
              <div className="relative">
                <select value={selectedScreen} onChange={e => setSelectedScreen(e.target.value)}
                  className="h-11 min-w-[150px] appearance-none rounded-xl border border-cine-border bg-cine-card px-4 pr-9 text-[12px] outline-none focus:border-cine-primary">
                  <option value="all">All screens</option>{screens.map(screen => <option key={screen.id} value={screen.id}>{screen.name}</option>)}
                </select>
                <ChevronDown size={13} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-cine-muted" />
              </div>
              <div className="flex h-11 items-center rounded-xl border border-cine-border bg-cine-card p-1">
                {(['all', 'published', 'draft'] as const).map(filter => (
                  <button key={filter} onClick={() => setShowFilter(filter)}
                    className={`h-full rounded-lg px-3 text-[11px] capitalize transition-colors ${showFilter === filter ? 'bg-[#292930] text-white' : 'text-cine-muted hover:text-white'}`}>
                    {filter === 'all' ? 'All' : filter}
                  </button>
                ))}
              </div>
            </div>
            <p className="flex items-center gap-2 text-[11px] text-cine-muted"><span className="h-2 w-2 rounded-full bg-cine-primary" />Selected shows · {filteredShows.length} scheduled</p>
          </div>

          <div className="overflow-hidden rounded-xl border border-cine-border bg-cine-card">
            <div className="overflow-x-auto">
              <div className="min-w-[980px]">
                <div className="flex border-b border-cine-border bg-[#1b1b21]">
                  <div className="flex w-[190px] shrink-0 items-center px-6 py-5 text-[10px] font-medium uppercase tracking-wider text-cine-muted">Screen</div>
                  <div className="relative h-[62px] flex-1">
                    {timelineHours.map(hour => <span key={hour} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[11px] text-cine-muted"
                      style={{ left: `${((hour - START_HOUR) / (END_HOUR - START_HOUR)) * 100}%` }}>{formatTime(`${String(hour).padStart(2, '0')}:00`)}</span>)}
                  </div>
                </div>
                {screens.filter(screen => selectedScreen === 'all' || screen.id === selectedScreen).map(screen => {
                  const screenShows = filteredShows.filter(show => show.screenId === screen.id).sort((a, b) => a.startTime.localeCompare(b.startTime))
                  return (
                    <div key={screen.id} className="flex min-h-[115px] border-b border-cine-border last:border-b-0">
                      <div className="flex w-[190px] shrink-0 flex-col justify-center border-r border-cine-border px-6">
                        <span className="text-[13px] font-semibold">{screen.name}</span>
                        <span className="mt-1 text-[11px] text-cine-muted">{screen.capacity} seats</span>
                        <span className="mt-2 w-fit rounded-full bg-[#292930] px-2.5 py-1 text-[10px] text-gray-300">{screen.format}</span>
                      </div>
                      <div className="relative min-h-[115px] flex-1">
                        {timelineHours.map(hour => <div key={hour} className="absolute inset-y-0 border-l border-cine-border/60"
                          style={{ left: `${((hour - START_HOUR) / (END_HOUR - START_HOUR)) * 100}%` }} />)}
                        {showCurrentTime && <div className="absolute inset-y-0 z-20 w-px bg-cine-primary" style={{ left: currentTimeLeft }}>
                          <span className="absolute -left-[4px] -top-[1px] h-2 w-2 rounded-full bg-cine-primary ring-2 ring-cine-card" />
                        </div>}
                        {screenShows.map(show => {
                          const position = getShowPosition(show)
                          const hasConflict = conflictIds.has(show.id)
                          const isPublished = show.status === 'published'
                          return (
                            <div key={show.id} className="absolute inset-y-0" style={{ left: position.left, width: `calc(${position.width} + ${position.bufferWidth})` }}>
                              <div title={`${show.movie} · ${formatTime(show.startTime)} – ${formatTime(position.endTime)}`}
                                className={`absolute left-0 top-1/2 z-10 flex h-[76px] -translate-y-1/2 flex-col justify-between overflow-hidden rounded-xl border px-3 py-2 ${hasConflict ? 'border-red-500/60 bg-red-950/60' : 'border-cine-border bg-[#222229] hover:border-cine-primary/60'}`} style={{ width: `calc(100% - ${position.bufferWidth})` }}>
                                <div className="flex min-w-0 items-center gap-2"><Film size={13} className="shrink-0 text-cine-primary" /><p className="truncate text-[12px] font-semibold">{show.movie}</p>{hasConflict && <AlertTriangle size={12} className="shrink-0 text-red-400" />}</div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate text-[10px] text-cine-muted">{formatTime(show.startTime)} – {formatTime(position.endTime)}</span>
                                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-medium ${isPublished ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>{isPublished ? 'Published' : 'Draft'}</span>
                                </div>
                              </div>
                              {show.buffer > 0 && <div title={`${show.buffer}-minute turnaround buffer`}
                                className="absolute top-1/2 z-[5] flex h-[64px] -translate-y-1/2 items-center justify-center border border-amber-500/30 bg-[repeating-linear-gradient(135deg,rgba(245,158,11,.13)_0px,rgba(245,158,11,.13)_5px,transparent_5px,transparent_10px)] text-[10px] font-medium text-amber-400"
                                style={{ left: `calc(100% - ${position.bufferWidth})`, width: position.bufferWidth, minWidth: '30px' }}>{show.buffer}m</div>}
                            </div>
                          )
                        })}
                        {!screenShows.length && <button onClick={() => { setScreenId(screen.id); setScreenLocked(true); setMovieId(movies[0]?.id ?? ''); setStartTime('10:00'); setFormError(''); setModalOpen(true) }}
                          className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-lg border border-dashed border-cine-border px-4 py-3 text-[11px] text-cine-muted hover:border-cine-primary/60 hover:text-white">
                          <Plus size={14} /> No shows scheduled · Add show to {screen.name}
                        </button>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
            {!filteredShows.length && screens.length > 0 && <div className="border-t border-cine-border px-5 py-3 text-center text-[11px] text-cine-muted">No {showFilter === 'all' ? '' : `${showFilter} `}shows scheduled for {formatDate(selectedDate)}.</div>}
          </div>

          <div className="rounded-xl border border-cine-border bg-cine-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#24242c] text-cine-primary"><Clock size={19} /></div>
                <div><h3 className="text-[13px] font-semibold">A little room between the credits</h3><p className="mt-1 text-[11px] text-cine-muted">A 20-minute turnaround is included between shows. New shows are saved as drafts.</p></div>
              </div>
              <button onClick={() => setWeeklyOpen(!weeklyOpen)} className="inline-flex items-center gap-2 rounded-xl border border-cine-border bg-[#222229] px-5 py-3 text-[11px] font-semibold hover:bg-[#303039]">
                <CalendarRange size={15} /> {weeklyOpen ? 'Hide weekly schedule' : 'View weekly schedule'}
              </button>
            </div>
            {weeklyOpen && <div className="mt-5 grid grid-cols-2 gap-2 border-t border-cine-border pt-4 sm:grid-cols-4 lg:grid-cols-7">
              {weeklyStats.map(day => <button key={day.date} onClick={() => setSelectedDate(day.date)}
                className={`rounded-xl border p-3 text-left ${selectedDate === day.date ? 'border-cine-primary bg-cine-primary/10' : 'border-cine-border bg-[#222229] hover:border-gray-500'}`}>
                <p className="text-[10px] text-cine-muted">{day.day}</p><p className="mt-1 text-lg font-semibold">{day.number}</p><p className="mt-2 text-[10px] text-cine-muted">{day.count} shows</p>
              </button>)}
            </div>}
          </div>
        </>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onMouseDown={e => { if (e.target === e.currentTarget && !saving) setModalOpen(false) }}>
          <div className="w-full max-w-[480px] bg-cine-card border border-cine-border rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-5">
              <div><h2 className="text-[14px] font-semibold">Schedule a show</h2><p className="text-[9px] text-cine-muted mt-1">Add a movie screening to your theatre.</p></div>
              <button onClick={() => setModalOpen(false)} disabled={saving} className="text-cine-muted hover:text-white" aria-label="Close modal"><X size={17} /></button>
            </div>
            <form onSubmit={handleAddShow} className="space-y-4">
              <div className="space-y-2"><label className="text-[9px] text-cine-muted">Movie</label>
                <select value={movieId} onChange={e => handleMovieChange(e.target.value)} required className="w-full bg-[#222229] border border-cine-border rounded-lg px-3 py-2.5 text-[10px] outline-none focus:border-cine-primary">
                  <option value="">Select movie</option>{movies.map(item => <option key={item.id} value={item.id}>{item.title}{item.runtime ? ` · ${item.runtime} min` : ' · Runtime unavailable'}</option>)}
                </select>
              </div>
              <div className="space-y-2"><label className="text-[9px] text-cine-muted">Auditorium</label>
                {screenLocked ? (
                  <div className="flex w-full items-center justify-between rounded-lg border border-cine-border bg-[#222229] px-3 py-2.5 text-[10px]">
                    <span>{screens.find(screen => screen.id === screenId)?.name ?? 'Selected auditorium'} · {screens.find(screen => screen.id === screenId)?.format ?? ''}</span>
                    <span className="text-emerald-400">Selected</span>
                  </div>
                ) : (
                  <select value={screenId} onChange={e => setScreenId(e.target.value)} required className="w-full bg-[#222229] border border-cine-border rounded-lg px-3 py-2.5 text-[10px] outline-none focus:border-cine-primary">
                    <option value="">Select auditorium</option>{screens.map(screen => <option key={screen.id} value={screen.id}>{screen.name} · {screen.format}</option>)}
                  </select>
                )}
              </div>
              <div className="space-y-2"><label className="text-[9px] text-cine-muted">Show date</label><input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} required className="w-full bg-[#222229] border border-cine-border rounded-lg px-3 py-2.5 text-[10px] outline-none focus:border-cine-primary [color-scheme:dark]" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2"><label className="text-[9px] text-cine-muted">Start time</label><input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} required className="w-full bg-[#222229] border border-cine-border rounded-lg px-3 py-2.5 text-[10px] outline-none focus:border-cine-primary [color-scheme:dark]" /></div>
                <div className="space-y-2"><label className="text-[9px] text-cine-muted">Movie duration</label>
                  <div className="flex min-h-[42px] items-center rounded-lg border border-cine-border bg-[#222229] px-3 py-2.5 text-[10px]">
                    {selectedMovie?.runtime ? <><Clock size={13} className="mr-2 text-cine-muted" />{selectedMovie.runtime} minutes <span className="ml-2 text-emerald-400">From movie details</span></> : <span className="text-amber-400">Runtime unavailable in Movie Management</span>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[9px] text-cine-muted bg-[#222229] rounded-lg p-3"><Clock size={13} /><span>End time: {startTime && selectedMovie?.runtime && selectedMovie.runtime > 0 ? formatTime(minutesToTime(timeToMinutes(startTime) + selectedMovie.runtime)) : '--:--'} · 20-minute turnaround required</span></div>
              {formError && <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-[9px] text-red-400"><AlertTriangle size={13} className="shrink-0" />{formError}</div>}
              <div className="flex gap-2 pt-2">
                <button type="button" disabled={saving} onClick={() => setModalOpen(false)} className="flex-1 border border-cine-border rounded-lg py-2.5 text-[10px] hover:bg-[#303039]">Cancel</button>
                <button type="submit" disabled={saving || !selectedMovie?.runtime || selectedMovie.runtime <= 0} className="flex-1 bg-cine-primary hover:bg-[#d90040] disabled:opacity-50 rounded-lg py-2.5 text-[10px] font-semibold">{saving ? 'Saving...' : 'Save as draft'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
