import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ExternalLink, Search, X, Star, LoaderCircle,
  ChevronLeft, ChevronRight, Film,
} from 'lucide-react'
import {
  searchTMDBMovies,
  type TMDBMovie,
} from '../../../services/tmdbService'
import { supabase } from '../../../lib/supabaseClient'
import { useTheatre } from '../../../contexts/TheatreContext'

type Tab = 'My catalogue' | 'Now showing' | 'Coming soon'
interface CatalogueMovie {
  id: string
  movieId: string
  tmdbId: number
  title: string
  year: number | null
  genre: string
  runtime: number | null
  language: string
  rating: number
  status: string
  posterPath: string | null
}
const posterUrl = (path: string | null) =>
  path ? (path.startsWith('http') ? path : `https://image.tmdb.org/t/p/w500${path}`) : null

export default function MovieManagement() {
  const { selectedTheatre } = useTheatre()
  const [movies, setMovies] = useState<CatalogueMovie[]>([])
  const [activeTab, setActiveTab] = useState<Tab>('My catalogue')
  const [search, setSearch] = useState('')
  const [tmdbOpen, setTmdbOpen] = useState(false)
  const [selectedMovie, setSelectedMovie] = useState<CatalogueMovie | null>(null)
  const [tmdbResults, setTmdbResults] = useState<TMDBMovie[]>([])
  const [tmdbLoading, setTmdbLoading] = useState(false)
  const [tmdbQuery, setTmdbQuery] = useState('')
  const [tmdbError, setTmdbError] = useState('')
  const [tmdbPage, setTmdbPage] = useState(1)
  const [tmdbTotalPages, setTmdbTotalPages] = useState(1)
  const [tmdbHasSearched, setTmdbHasSearched] = useState(false)
  const [importingId, setImportingId] = useState<number | null>(null)
  const [importedIds, setImportedIds] = useState<number[]>([])
  const [catalogueLoading, setCatalogueLoading] = useState(true)
  const [catalogueError, setCatalogueError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const loadCatalogue = useCallback(async () => {
    if (!selectedTheatre?.id) {
      setMovies([])
      setCatalogueLoading(false)
      return
    }
    setCatalogueLoading(true)
    setCatalogueError('')
    const { data, error } = await supabase
      .from('theatre_movies')
      .select(`
        id,status,
        movie:movies!inner(id,tmdb_id,title,release_date,runtime,original_language,genre_ids,vote_average,poster_path)
      `)
      .eq('theatre_id', selectedTheatre.id)
      .order('created_at', { ascending: false })

    if (error) {
      setCatalogueError(error.message)
      setMovies([])
      setCatalogueLoading(false)
      return
    }

    const rows = (data ?? []).map((row: any) => {
      const movie = Array.isArray(row.movie) ? row.movie[0] : row.movie
      const releaseYear = movie?.release_date
        ? Number(String(movie.release_date).slice(0, 4))
        : null
      return {
        id: row.id,
        movieId: movie?.id ?? '',
        tmdbId: movie?.tmdb_id ?? 0,
        title: movie?.title ?? 'Untitled movie',
        year: Number.isFinite(releaseYear) ? releaseYear : null,
        genre: Array.isArray(movie?.genre_ids) && movie.genre_ids.length
          ? `TMDB genres · ${movie.genre_ids.slice(0, 3).join(', ')}`
          : 'Genre information unavailable',
        runtime: movie?.runtime ?? null,
        language: movie?.original_language?.toUpperCase() ?? 'N/A',
        rating: Number(movie?.vote_average ?? 0),
        status: row.status ?? 'upcoming',
        posterPath: movie?.poster_path ?? null,
      } as CatalogueMovie
    })
    setMovies(rows)
    setCatalogueLoading(false)
  }, [selectedTheatre?.id])

  useEffect(() => { void loadCatalogue() }, [loadCatalogue])

  const handleTMDBSearch = async (page = 1) => {
    if (!tmdbQuery.trim()) {
      setTmdbError('Please enter a movie title.')
      return
    }
    try {
      setTmdbLoading(true)
      setTmdbError('')
      setTmdbHasSearched(true)
      const response = await searchTMDBMovies(tmdbQuery, page)
      setTmdbResults(response.results)
      setTmdbPage(response.page)
      setTmdbTotalPages(response.total_pages)
    } catch (error) {
      setTmdbResults([])
      setTmdbError(error instanceof Error ? error.message : 'Something went wrong while searching.')
    } finally {
      setTmdbLoading(false)
    }
  }

  const handleImport = async (movie: TMDBMovie) => {
    if (!selectedTheatre?.id) {
      setTmdbError('Select a theatre before importing movies.')
      return
    }
    setImportingId(movie.tmdb_id)
    setTmdbError('')
    setSuccessMessage('')
    try {
      const { data: sessionData, error: sessionError } =
  await supabase.auth.getSession()

console.log('CineBook authentication diagnostic:', {
  userId: sessionData.session?.user?.id,
  hasSession: !!sessionData.session,
  sessionError,
})
      const { data: savedMovie, error: movieError } = await supabase
        .from('movies')
        .upsert({
          
          tmdb_id: movie.tmdb_id,
          title: movie.title,
          original_title: movie.original_title || movie.title,
          overview: movie.overview || null,
          poster_path: movie.poster_path || null,
          backdrop_path: movie.backdrop_path || null,
          release_date: movie.release_date || null,
          vote_average: movie.rating ?? 0,
          vote_count: movie.vote_count ?? 0,
          original_language: movie.original_language || null,
          genre_ids: movie.genre_ids ?? [],
          runtime: movie.runtime,
        }, { onConflict: 'tmdb_id' })
        .select('id')
        .single()

      if (movieError) throw movieError

      const { data: authData } = await supabase.auth.getUser()
      const { error: catalogueError } = await supabase
        .from('theatre_movies')
        .upsert({
          theatre_id: selectedTheatre.id,
          movie_id: savedMovie.id,
          added_by: authData.user?.id ?? null,
          languages: movie.original_language ? [movie.original_language] : [],
        }, { onConflict: 'theatre_id,movie_id' })

      if (catalogueError) throw catalogueError

      setImportedIds(previous => previous.includes(movie.tmdb_id) ? previous : [...previous, movie.tmdb_id])
      setSuccessMessage(`${movie.title} was added to this theatre's catalogue.`)
      await loadCatalogue()
    } catch (error) {
      // Supabase/PostgREST errors are plain objects, not always JavaScript Error instances.
      console.error('Movie import failed:', error)
      const dbError = error as {
        message?: string
        details?: string
        hint?: string
        code?: string
      }
      const diagnostic = [
        dbError?.message,
        dbError?.details,
        dbError?.hint ? `Hint: ${dbError.hint}` : '',
        dbError?.code ? `Code: ${dbError.code}` : '',
      ].filter(Boolean).join(' | ')
      setTmdbError(
        diagnostic ||
        (error instanceof Error ? error.message : 'Unknown error while importing movie. Check the browser console for details.')
      )
    } finally {
      setImportingId(null)
    }
  }

  const tabs: Tab[] = ['My catalogue', 'Now showing', 'Coming soon']
  const filteredMovies = useMemo(() => movies.filter(movie => {
    const status = movie.status.toLowerCase()
    const matchesTab =
      activeTab === 'My catalogue' ||
      (activeTab === 'Now showing' && ['now_showing', 'now showing', 'active'].includes(status)) ||
      (activeTab === 'Coming soon' && !['now_showing', 'now showing', 'active'].includes(status))
    return matchesTab && movie.title.toLowerCase().includes(search.toLowerCase())
  }), [movies, activeTab, search])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight">Movie Management</h1>
          <p className="text-[11px] text-cine-muted mt-2">Your catalogue, ready for the big screen.</p>
        </div>
        <button onClick={() => {
          setTmdbOpen(true)
          setTmdbQuery('')
          setTmdbResults([])
          setTmdbError('')
          setSuccessMessage('')
          setTmdbHasSearched(false)
          setTmdbPage(1)
          setImportedIds(movies.map(item => item.tmdbId))
        }} className="bg-cine-primary hover:bg-[#d90040] rounded-lg px-5 py-2.5 text-[10px] font-semibold transition-colors">
          Search TMDB
        </button>
      </div>

      {!selectedTheatre?.id && <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">Select a theatre to view and manage its movie catalogue.</div>}
      {catalogueError && <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">{catalogueError}</div>}

      <div className="flex flex-wrap justify-between items-center gap-4">
        <div className="flex items-center gap-6 border-b border-cine-border">
          {tabs.map(tab => <button key={tab} onClick={() => setActiveTab(tab)}
            className={`text-[10px] pb-3 transition-colors relative ${activeTab === tab ? 'text-white font-semibold' : 'text-cine-muted hover:text-white'}`}>
            {tab}{tab === 'My catalogue' && <span className="ml-1.5 text-cine-muted">({movies.length})</span>}
            {activeTab === tab && <span className="absolute bottom-0 left-0 w-full h-[2px] bg-cine-primary" />}
          </button>)}
        </div>
        <div className="relative w-full sm:w-[240px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-cine-muted" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search your movies..."
            className="w-full bg-cine-card border border-cine-border rounded-lg pl-9 pr-3 py-2.5 text-[10px] outline-none focus:border-cine-primary placeholder:text-cine-muted" />
        </div>
      </div>

      {catalogueLoading ? (
        <div className="flex items-center justify-center gap-2 bg-cine-card border border-cine-border rounded-xl py-16 text-xs text-cine-muted"><LoaderCircle size={16} className="animate-spin" /> Loading catalogue...</div>
      ) : filteredMovies.length ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredMovies.map(movie => (
            <div key={movie.id} className="bg-cine-card border border-cine-border rounded-xl overflow-hidden">
              <button type="button" onClick={() => setSelectedMovie(movie)} className="block w-full text-left">
                <div className="aspect-[16/9] bg-[#202027] relative overflow-hidden">
                  {posterUrl(movie.posterPath) ? <img src={posterUrl(movie.posterPath)!} alt={movie.title} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-cine-muted"><Film size={28} /></div>}
                  <span className="absolute top-2 right-2 bg-black/80 rounded-md px-2 py-1 flex items-center gap-1 text-[9px]"><Star size={10} fill="#e5bb65" className="text-[#e5bb65]" />{movie.rating.toFixed(1)}</span>
                </div>
                <div className="p-4">
                  <h3 className="text-[12px] font-semibold truncate">{movie.title}</h3>
                  <p className="text-[9px] text-cine-muted mt-1">{movie.year ?? 'Release year unavailable'} · {movie.runtime ? `${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}m` : 'Runtime unavailable'}</p>
                  <p className="text-[9px] text-cine-muted mt-1">{movie.language}</p>
                  <p className="text-[9px] text-cine-muted mt-3">{movie.status.replaceAll('_', ' ')}</p>
                </div>
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-cine-card border border-cine-border rounded-xl py-16 text-center">
          <Search size={24} className="mx-auto text-cine-muted mb-3" />
          <p className="text-sm font-medium">No movies found</p>
          <p className="text-[10px] text-cine-muted mt-2">Import movies from TMDB or change your search/category.</p>
        </div>
      )}

      {tmdbOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-cine-card border border-cine-border rounded-xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-cine-border">
              <div><h2 className="text-base font-semibold">Search TMDB</h2><p className="text-[10px] text-cine-muted mt-1">Discover movies and add them to this theatre catalogue.</p></div>
              <button onClick={() => { setTmdbOpen(false); setTmdbError('') }} aria-label="Close search" className="text-cine-muted hover:text-white"><X size={18} /></button>
            </div>
            <form onSubmit={e => { e.preventDefault(); void handleTMDBSearch(1) }} className="p-5 border-b border-cine-border">
              <div className="flex gap-2">
                <div className="relative flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-cine-muted" />
                  <input autoFocus value={tmdbQuery} onChange={e => setTmdbQuery(e.target.value)} placeholder="Search movie title..." className="w-full bg-[#222229] border border-cine-border rounded-lg pl-10 pr-3 py-3 text-xs outline-none focus:border-cine-primary" />
                </div>
                <button type="submit" disabled={tmdbLoading || !tmdbQuery.trim()} className="bg-cine-primary hover:bg-[#d90040] disabled:opacity-50 px-5 rounded-lg text-xs font-semibold flex items-center gap-2">{tmdbLoading ? <LoaderCircle size={14} className="animate-spin" /> : <Search size={14} />}Search</button>
              </div>
            </form>
            <div className="flex-1 overflow-y-auto p-5">
              {successMessage && <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">{successMessage}</div>}
              {tmdbLoading && <div className="flex flex-col items-center justify-center py-16"><LoaderCircle size={28} className="animate-spin text-cine-primary" /><p className="text-xs text-cine-muted mt-4">Searching movies on TMDB...</p></div>}
              {!tmdbLoading && tmdbError && <div className="text-center py-12"><p className="text-sm text-red-400">{tmdbError}</p><button onClick={() => void handleTMDBSearch(1)} className="text-xs text-cine-primary mt-4">Try again</button></div>}
              {!tmdbLoading && !tmdbError && !tmdbHasSearched && <div className="text-center py-16"><Search size={30} className="mx-auto text-cine-muted" /><p className="text-sm font-medium mt-4">Discover movies</p><p className="text-[10px] text-cine-muted mt-2">Search for a movie to explore the TMDB catalogue.</p></div>}
              {!tmdbLoading && !tmdbError && tmdbHasSearched && !tmdbResults.length && <div className="text-center py-16"><p className="text-sm font-medium">No movies found</p><p className="text-[10px] text-cine-muted mt-2">Try another movie title.</p></div>}
              {!tmdbLoading && tmdbResults.length > 0 && <>
                <div className="flex justify-between items-center mb-4"><p className="text-[10px] text-cine-muted">Found movies matching your search</p><p className="text-[10px] text-cine-muted">Page {tmdbPage} of {tmdbTotalPages}</p></div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {tmdbResults.map(movie => {
                    const alreadyImported = importedIds.includes(movie.tmdb_id)
                    const importing = importingId === movie.tmdb_id
                    return <div key={movie.tmdb_id} className="bg-[#202027] border border-cine-border rounded-lg overflow-hidden group">
                      <div className="aspect-[2/3] bg-[#292930] relative overflow-hidden">
                        {movie.poster_url ? <img src={movie.poster_url} alt={movie.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" /> : <div className="w-full h-full flex items-center justify-center text-cine-muted text-xs">No poster available</div>}
                        <div className="absolute top-2 right-2 bg-black/80 rounded-md px-2 py-1 flex items-center gap-1"><Star size={10} fill="#e5bb65" className="text-[#e5bb65]" /><span className="text-[9px] text-white">{movie.rating?.toFixed(1) ?? 'N/A'}</span></div>
                      </div>
                      <div className="p-2.5">
                        <h3 className="text-[11px] font-semibold truncate" title={movie.title}>{movie.title}</h3>
                        <p className="text-[9px] text-cine-muted mt-1">{movie.release_date ? movie.release_date.substring(0, 4) : 'Release date unavailable'}</p>
                        <p className="text-[9px] text-cine-muted mt-1">{movie.original_language?.toUpperCase() || 'N/A'}</p>
                        <button onClick={() => void handleImport(movie)} disabled={alreadyImported || importing || !selectedTheatre?.id}
                          className={`w-full rounded-md py-2 mt-3 text-[9px] font-semibold ${alreadyImported ? 'bg-emerald-500/10 text-emerald-300 cursor-default' : 'bg-cine-primary hover:bg-[#d90040] disabled:opacity-50 text-white'}`}>
                          {importing ? 'Importing...' : alreadyImported ? 'Added to catalogue' : 'Import movie'}
                        </button>
                      </div>
                    </div>
                  })}
                </div>
                <div className="flex justify-center items-center gap-4 mt-7">
                  <button disabled={tmdbPage <= 1 || tmdbLoading} onClick={() => void handleTMDBSearch(tmdbPage - 1)} className="p-2 bg-[#222229] border border-cine-border rounded-lg disabled:opacity-30" aria-label="Previous page"><ChevronLeft size={15} /></button>
                  <span className="text-[10px] text-cine-muted">Page {tmdbPage} / {tmdbTotalPages}</span>
                  <button disabled={tmdbPage >= tmdbTotalPages || tmdbLoading} onClick={() => void handleTMDBSearch(tmdbPage + 1)} className="p-2 bg-[#222229] border border-cine-border rounded-lg disabled:opacity-30" aria-label="Next page"><ChevronRight size={15} /></button>
                </div>
              </>}
            </div>
            <div className="border-t border-cine-border p-3"><p className="text-[9px] text-cine-muted text-center">Movie metadata and artwork provided by TMDB.</p></div>
          </div>
        </div>
      )}

      {selectedMovie && <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
        <div className="bg-cine-card border border-cine-border rounded-xl w-full max-w-md p-6">
          <div className="flex justify-between items-center"><h2 className="text-sm font-semibold">Manage movie</h2><button onClick={() => setSelectedMovie(null)} aria-label="Close"><X size={18} className="text-cine-muted" /></button></div>
          <h3 className="text-lg font-bold mt-6">{selectedMovie.title}</h3>
          <p className="text-[10px] text-cine-muted mt-2">{selectedMovie.year ?? 'Year unavailable'} · {selectedMovie.genre}</p>
          <div className="border-t border-cine-border my-5" />
          <div className="flex justify-between text-xs mb-4"><span className="text-cine-muted">Catalogue status</span><span>{selectedMovie.status}</span></div>
          <div className="flex justify-between text-xs mb-6"><span className="text-cine-muted">Runtime</span><span>{selectedMovie.runtime ? `${selectedMovie.runtime} minutes` : 'Not available'}</span></div>
          <button onClick={() => setSelectedMovie(null)} className="w-full bg-[#222229] border border-cine-border rounded-lg py-3 text-xs">Close</button>
        </div>
      </div>}

      <div className="bg-cine-card border border-cine-border rounded-xl p-4">
        <div className="flex items-center gap-2"><ExternalLink size={13} className="text-cine-muted" /><p className="text-[10px] font-medium">Movie details powered by TMDB</p></div>
        <p className="text-[9px] text-cine-muted mt-2">Imported movies are saved to the shared movies catalogue and linked to the currently selected theatre.</p>
      </div>
    </div>
  )
}
