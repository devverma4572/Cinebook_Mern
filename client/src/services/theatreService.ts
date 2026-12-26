import { apiClient } from '../lib/apiClient'
import type { Theatre } from '../features/theatre/hub/types'
interface Form {
  name: string
  theatreCode: string
  address: string
  city: string
  locality: string
  contactNumber: string
  supportEmail: string
  about: string
  amenities: string[]
  openingTime: string
  closingTime: string
}
interface RecordData extends Omit<Form, 'openingTime' | 'closingTime'> {
  _id: string
  slug: string
  owner: string
  approvalStatus: Theatre['approval_status']
  status: Theatre['status']
  role?: string
  membershipStatus?: string
  membershipId?: string
  operatingHours?: { opening: string; closing: string }
  createdAt: string
  updatedAt: string
  reviewedAt?: string
  reviewedBy?: string
  rejectionReason?: string
}
function payload(form: Form) {
  const {
    name,
    theatreCode,
    address,
    city,
    locality,
    contactNumber,
    supportEmail,
    about,
    amenities,
    openingTime,
    closingTime,
  } = form
  return {
    name,
    theatreCode,
    address,
    city,
    locality,
    contactNumber,
    supportEmail,
    about,
    amenities,
    operatingHours: { opening: openingTime, closing: closingTime },
  }
}
function view(t: RecordData): Theatre {
  return {
    id: t._id,
    name: t.name,
    slug: t.slug,
    theatre_code: t.theatreCode ?? '',
    address: t.address ?? null,
    city: t.city ?? null,
    locality: t.locality ?? null,
    contact_number: t.contactNumber ?? null,
    support_email: t.supportEmail ?? null,
    about: t.about ?? null,
    amenities: t.amenities ?? [],
    operating_hours: t.operatingHours ?? null,
    created_by: t.owner,
    created_at: t.createdAt,
    updated_at: t.updatedAt,
    approved_by: t.reviewedBy ?? null,
    approved_at:
      t.approvalStatus === 'approved' ? (t.reviewedAt ?? null) : null,
    reviewed_at: t.reviewedAt ?? null,
    rejection_reason: t.rejectionReason ?? null,
    approval_status: t.approvalStatus,
    status: t.status,
    role: t.role,
    membershipId: t.membershipId,
    membershipStatus: t.membershipStatus,
  }
}
export const theatreService = {
  list: async () => (await apiClient<RecordData[]>('/theatres/my')).map(view),
  adminList: async () =>
    (await apiClient<RecordData[]>('/admin/theatres')).map(view),
  get: async (id: string) =>
    view(await apiClient<RecordData>('/theatres/' + id)),
  register: (form: Form) => apiClient('/theatres', payload(form)),
  update: (id: string, form: Form) =>
    apiClient('/theatres/' + id, payload(form), 'PATCH'),
  review: (id: string, reason?: string) =>
    apiClient(
      '/theatres/' + id + '/approval',
      reason
        ? { approvalStatus: 'rejected', rejectionReason: reason }
        : { approvalStatus: 'approved' },
      'PATCH',
    ),
  status: (id: string, status: Theatre['status']) =>
    apiClient('/theatres/' + id + '/status', { status }, 'PATCH'),
}
