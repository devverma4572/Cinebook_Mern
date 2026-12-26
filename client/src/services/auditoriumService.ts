import { apiClient } from '../lib/apiClient'
import type { Auditorium } from '../features/theatre/screens/cinema-lounge/types'
type RecordData = Auditorium & { _id: string }
const path = (id: string) => '/theatres/' + id + '/auditoriums'
const view = (row: RecordData): Auditorium => ({ ...row, id: row._id })
export const auditoriumService = {
  list: async (id: string) =>
    (await apiClient<RecordData[]>(path(id)))
      .filter((x) => x.status === 'active')
      .map(view),
  create: async (id: string, data: Omit<Auditorium, 'id' | 'status'>) =>
    view(await apiClient<RecordData>(path(id), data)),
  deactivate: (id: string, screen: string) =>
    apiClient(
      path(id) + '/' + screen + '/status',
      { status: 'inactive' },
      'PATCH',
    ),
}
