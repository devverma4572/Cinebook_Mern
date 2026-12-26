import { apiClient } from '../lib/apiClient'
import type {
  SeatCategory,
  SeatingSection,
} from '../features/theatre/screens/components/Seat'

type Layout = {
  version: number
  categories: SeatCategory[]
  sections: SeatingSection[]
}
function encodePrice<T extends { price: number }>({ price, ...data }: T) {
  const pricePaise = Math.round(price * 100)
  if (
    !Number.isSafeInteger(pricePaise) ||
    pricePaise < 0 ||
    Math.abs(price * 100 - pricePaise) > 0.000001
  )
    throw new Error(
      'Enter a non-negative price with at most two decimal places.',
    )
  return { ...data, pricePaise }
}
function encode(layout: Layout) {
  return {
    version: layout.version,
    categories: layout.categories.map(encodePrice),
    sections: layout.sections.map((section) => ({
      ...section,
      rows: section.rows.map((row) => ({
        ...row,
        seats: row.seats.map(encodePrice),
      })),
    })),
  }
}
type Wire = ReturnType<typeof encode>
function decodePrice<T extends { pricePaise: number }>({
  pricePaise,
  ...data
}: T) {
  return { ...data, price: pricePaise / 100 }
}
function decode(config: Wire): Layout {
  return {
    version: config.version,
    categories: config.categories.map(decodePrice),
    sections: config.sections.map((section) => ({
      ...section,
      rows: section.rows.map((row) => ({
        ...row,
        seats: row.seats.map(decodePrice),
      })),
    })),
  }
}
type Template = {
  _id: string
  name: string
  description?: string
  config: Wire
  createdAt: string
}
function view(t: Template) {
  return {
    id: t._id,
    name: t.name,
    description: t.description ?? null,
    layout_config: decode(t.config),
    created_at: t.createdAt,
  }
}
export function layouts(theatre: string, screen: string) {
  const base = '/theatres/' + theatre
  const audi = base + '/auditoriums/' + screen
  const templates = base + '/layout-templates'
  return {
    async read() {
      const saved = await apiClient<{ config: Wire; revision: number } | null>(
        audi + '/layout',
      )
      return saved
        ? { config: decode(saved.config), revision: saved.revision }
        : null
    },
    save: (layout: Layout, revision: number) =>
      apiClient<{ revision: number }>(
        audi + '/layout',
        { config: encode(layout), revision },
        'PUT',
      ),
    create: (name: string, description: string, layout: Layout) =>
      apiClient(templates, { name, description, config: encode(layout) }),
    list: async () => (await apiClient<Template[]>(templates)).map(view),
    apply: async (templateId: string) =>
      decode(await apiClient<Wire>(audi + '/apply-template', { templateId })),
    rename: async (id: string, name: string) =>
      view(await apiClient<Template>(templates + '/' + id, { name }, 'PATCH')),
    remove: (id: string) => apiClient(templates + '/' + id, {}, 'DELETE'),
  }
}
