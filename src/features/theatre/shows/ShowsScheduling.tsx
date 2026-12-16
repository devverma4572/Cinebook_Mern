import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import {
  Plus, CalendarDays, ChevronDown, X, Clock, Film,
  AlertTriangle, CalendarRange, LoaderCircle,
} from 'lucide-react'
import { supabase } from '../../../lib/supabaseClient'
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
  const [modalOpen, setModalOpen] = useState(false)
  const [weeklyOpen, setWeeklyOpen] = useState(false)
  const [movieId, setMovieId] = useState('')
  const [screenId, setScreenId] = useState(routeState.selectedScreenId ?? '')
  const [startTime, setStartTime] = useState('10:00')
  const [duration, setDuration] = useState('')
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
      supabase
        .from('screens')
        .select('id,name,projection,sound_system,seat_capacity')
        .eq('theatre_id', selectedTheatre.id)
        .eq('status', 'active')
        .order('sort_order', { ascending: true }),
      supabase
        .from('theatre_movies')
        .select('id,languages,formats,movie:movies!inner(id,title,runtime)')
        .eq('theatre_id', selectedTheatre.id),
      supabase
        .from('shows')
        .select(`
          id,screen_id,theatre_movie_id,start_at,end_at,duration_minutes,buffer_minutes,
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
      }
    }))
    setLoading(false)
  }, [selectedTheatre?.id])

  useEffect(() => { void loadData() }, [loadData])

  useEffect(() => {
    if (routeState.selectedScreenId) {
      setScreenId(routeState.selectedScreenId)
      setSelectedScreen(routeState.selectedScreenId)
      setModalOpen(true)
    }
  }, [routeState.selectedScreenId])

  const selectedMovie = movies.find(item => item.id === movieId) ?? null
  const filteredShows = useMemo(() => shows.filter(show =>
    show.date === selectedDate &&
    (selectedScreen === 'all' || show.screenId === selectedScreen)
  ), [shows, selectedDate, selectedScreen])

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
    setStartTime('10:00')
    setDuration(String(movies[0]?.runtime ?? ''))
    setFormError('')
    setModalOpen(true)
  }

  const handleMovieChange = (id: string) => {
    setMovieId(id)
    const chosen = movies.find(item => item.id === id)
    setDuration(String(chosen?.runtime ?? ''))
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
    const durationMinutes = Number(duration)
    if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
      setFormError('The selected movie does not have a valid runtime. Enter its duration in minutes.')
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
      const { data: layout, error: layoutError } = await supabase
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

      const { data: createdShow, error: showError } = await supabase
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

      const { error: priceError } = await supabase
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
    return {
      left: `${((start - START_HOUR * 60) / ((END_HOUR - START_HOUR) * 60)) * 100}%`,
      width: `${(show.duration / ((END_HOUR - START_HOUR) * 60)) * 100}%`,
      endTime: minutesToTime(start + show.duration),
    }
  }

  const timelineHours = [10, 12, 14, 16, 18, 20, 22]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight">Shows & Scheduling</h1>
          <p className="text-[11px] text-cine-muted mt-2">Plan the day. Fill every screen.</p>
        </div>
        <button onClick={openModal} disabled={loading || !screens.length || !movies.length}
          className="flex items-center justify-center gap-2 bg-cine-primary hover:bg-[#d90040] disabled:opacity-50 rounded-lg px-5 py-2.5 text-[10px] font-semibold transition-colors">
          <Plus size={13} /> Schedule show
        </button>
      </div>

      {pageError && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">{pageError}</div>
      )}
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
              {!screens.length && <p>No active auditoriums found. Add an auditorium in Screens & Seat Layout first.</p>}
              {!movies.length && <p className="mt-1">No movies are in this theatre catalogue. Import a movie from TMDB in Movie Management first.</p>}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)}
                  className="appearance-none bg-cine-card border border-cine-border rounded-lg px-3 py-2.5 pr-8 text-[10px] text-white outline-none focus:border-cine-primary [color-scheme:dark]" />
                <CalendarDays size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-cine-muted pointer-events-none" />
              </div>
              <div className="relative">
                <select value={selectedScreen} onChange={e => setSelectedScreen(e.target.value)}
                  className="appearance-none min-w-[150px] bg-cine-card border border-cine-border rounded-lg px-3 py-2.5 pr-8 text-[10px] outline-none focus:border-cine-primary">
                  <option value="all">All screens</option>
                  {screens.map(screen => <option key={screen.id} value={screen.id}>{screen.name}</option>)}
                </select>
                <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-cine-muted pointer-events-none" />
              </div>
            </div>
            <p className="text-[9px] text-cine-muted">Selected shows · {filteredShows.length} scheduled</p>
          </div>

          <div className="bg-cine-card border border-cine-border rounded-xl p-4 overflow-hidden">
            <div className="overflow-x-auto">
              <div className="min-w-[780px]">
                <div className="flex border-b border-cine-border pb-3">
                  <div className="w-[120px] shrink-0 text-[8px] text-cine-muted uppercase pl-1">Screen</div>
                  <div className="relative flex-1 h-5">
                    {timelineHours.map(hour => <span key={hour} className="absolute top-0 text-[8px] text-cine-muted -translate-x-1/2"
                      style={{ left: `${((hour - START_HOUR) / (END_HOUR - START_HOUR)) * 100}%` }}>{formatTime(`${String(hour).padStart(2, '0')}:00`)}</span>)}
                  </div>
                </div>
                {screens.filter(screen => selectedScreen === 'all' || screen.id === selectedScreen).map(screen => {
                  const screenShows = filteredShows.filter(show => show.screenId === screen.id).sort((a, b) => a.startTime.localeCompare(b.startTime))
                  return (
                    <div key={screen.id} className="flex border-b border-cine-border last:border-b-0 min-h-[69px]">
                      <div className="w-[120px] shrink-0 flex flex-col justify-center pr-2">
                        <span className="text-[10px] font-medium">{screen.name}</span>
                        <span className="text-[8px] text-cine-muted mt-1">{screen.format} · {screen.capacity} seats</span>
                      </div>
                      <div className="relative flex-1 min-h-[69px]">
                        {timelineHours.map(hour => <div key={hour} className="absolute top-0 bottom-0 border-l border-cine-border/50"
                          style={{ left: `${((hour - START_HOUR) / (END_HOUR - START_HOUR)) * 100}%` }} />)}
                        {screenShows.map(show => {
                          const position = getShowPosition(show)
                          const hasConflict = conflictIds.has(show.id)
                          return (
                            <div key={show.id} title={`${show.movie} · ${formatTime(show.startTime)} – ${formatTime(position.endTime)}`}
                              className={`absolute top-1/2 -translate-y-1/2 h-[53px] rounded-lg border px-2 py-2 overflow-hidden transition-colors ${hasConflict ? 'bg-red-950/50 border-red-500/50' : 'bg-[#222229] border-cine-border hover:border-cine-primary/60'}`}
                              style={{ left: position.left, width: position.width, minWidth: '100px' }}>
                              <div className="flex items-center gap-1"><Film size={10} className="text-cine-muted shrink-0" /><p className="text-[9px] font-medium truncate">{show.movie}</p></div>
                              <p className="text-[8px] text-cine-muted mt-1 truncate">{formatTime(show.startTime)} – {formatTime(position.endTime)}</p>
                              {hasConflict && <AlertTriangle size={10} className="absolute right-1 top-1 text-red-400" />}
                            </div>
                          )
                        })}
                        {!screenShows.length && <p className="absolute inset-0 flex items-center justify-center text-[9px] text-cine-muted">No shows scheduled</p>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
            {!filteredShows.length && <div className="py-8 text-center"><CalendarDays size={22} className="mx-auto text-cine-muted mb-2" /><p className="text-[11px] font-medium">No shows scheduled</p><p className="text-[9px] text-cine-muted mt-1">Try another date or schedule a new show.</p></div>}
          </div>

          <div className="bg-cine-card border border-cine-border rounded-xl p-4 sm:p-5">
            <div className="flex flex-wrap justify-between items-center gap-4">
              <div><h3 className="text-[11px] font-semibold">A little room between the credits</h3><p className="text-[9px] text-cine-muted mt-2">A 20-minute turnaround is included between shows. New shows are saved as drafts.</p></div>
              <button onClick={() => setWeeklyOpen(!weeklyOpen)} className="flex items-center gap-2 bg-[#222229] hover:bg-[#303039] border border-cine-border rounded-lg px-5 py-2.5 text-[9px] font-medium transition-colors"><CalendarRange size={13} />{weeklyOpen ? 'Hide weekly schedule' : 'View weekly schedule'}</button>
            </div>
            {weeklyOpen && <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mt-5 pt-4 border-t border-cine-border">
              {weeklyStats.map(day => <button key={day.date} onClick={() => setSelectedDate(day.date)} className={`rounded-lg border p-3 text-left transition-colors ${selectedDate === day.date ? 'border-cine-primary bg-cine-primary/10' : 'border-cine-border bg-[#222229] hover:border-gray-500'}`}><p className="text-[9px] text-cine-muted">{day.day}</p><p className="text-sm font-semibold mt-1">{day.number}</p><p className="text-[8px] text-cine-muted mt-2">{day.count} shows</p></button>)}
            </div>}
          </div>
        </>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onMouseDown={e => { if (e.target === e.currentTarget && !saving) setModalOpen(false) }}>
          <div className="w-full max-w-[430px] bg-cine-card border border-cine-border rounded-xl p-5 shadow-2xl">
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
              <div className="space-y-2"><label className="text-[9px] text-cine-muted">Screen</label>
                <select value={screenId} onChange={e => setScreenId(e.target.value)} required className="w-full bg-[#222229] border border-cine-border rounded-lg px-3 py-2.5 text-[10px] outline-none focus:border-cine-primary">
                  <option value="">Select auditorium</option>{screens.map(screen => <option key={screen.id} value={screen.id}>{screen.name} · {screen.format}</option>)}
                </select>
              </div>
              <div className="space-y-2"><label className="text-[9px] text-cine-muted">Show date</label><input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} required className="w-full bg-[#222229] border border-cine-border rounded-lg px-3 py-2.5 text-[10px] outline-none focus:border-cine-primary [color-scheme:dark]" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2"><label className="text-[9px] text-cine-muted">Start time</label><input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} required className="w-full bg-[#222229] border border-cine-border rounded-lg px-3 py-2.5 text-[10px] outline-none focus:border-cine-primary [color-scheme:dark]" /></div>
                <div className="space-y-2"><label className="text-[9px] text-cine-muted">Duration (minutes)</label><input type="number" min="1" max="720" value={duration} onChange={e => setDuration(e.target.value)} required className="w-full bg-[#222229] border border-cine-border rounded-lg px-3 py-2.5 text-[10px] outline-none focus:border-cine-primary" /></div>
              </div>
              <div className="flex items-center gap-2 text-[9px] text-cine-muted bg-[#222229] rounded-lg p-3"><Clock size={13} /><span>End time: {startTime && Number(duration) > 0 ? formatTime(minutesToTime(timeToMinutes(startTime) + Number(duration))) : '--:--'} · 20-minute turnaround required</span></div>
              {formError && <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-[9px] text-red-400"><AlertTriangle size={13} className="shrink-0" />{formError}</div>}
              <div className="flex gap-2 pt-2">
                <button type="button" disabled={saving} onClick={() => setModalOpen(false)} className="flex-1 border border-cine-border rounded-lg py-2.5 text-[10px] hover:bg-[#303039]">Cancel</button>
                <button type="submit" disabled={saving} className="flex-1 bg-cine-primary hover:bg-[#d90040] disabled:opacity-50 rounded-lg py-2.5 text-[10px] font-semibold">{saving ? 'Saving...' : 'Save as draft'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
