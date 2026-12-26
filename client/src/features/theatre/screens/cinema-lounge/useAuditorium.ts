import { useState, useEffect } from 'react'
import { useTheatre } from '../../../../contexts/TheatreContext'
import { auditoriumService } from '../../../../services/auditoriumService'
import type { Auditorium } from './types'
export function useAuditoriums() {
  const id = useTheatre().selectedTheatre?.id
  const [auditoriums, setAuditoriums] = useState<Auditorium[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (!id) return
    let active = true
    auditoriumService
      .list(id)
      .then((items) => {
        if (active) setAuditoriums(items)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id, attempt])
  async function addAuditorium(data: Omit<Auditorium, 'id' | 'status'>) {
    if (!id) throw new Error('Select a theatre')
    const created = await auditoriumService.create(id, data)
    setAuditoriums((prev) => [...prev, created])
    return created
  }
  async function deactivateAuditorium(screen: string) {
    if (!id) throw new Error('Select a theatre')
    await auditoriumService.deactivate(id, screen)
    setAuditoriums((prev) => prev.filter((x) => x.id !== screen))
  }
  function refreshAuditoriums() {
    setLoading(true)
    setError(null)
    retry((x) => x + 1)
  }
  return {
    auditoriums,
    loading,
    error,
    addAuditorium,
    deactivateAuditorium,
    refreshAuditoriums,
    usingPreviewData: false,
  }
}
