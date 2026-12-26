import { Schema, model } from 'mongoose'

const theatre = new Schema(
  {
    name: { type: String, required: true, trim: true },
    theatreCode: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
    },
    slug: String,
    address: String,
    city: String,
    locality: String,
    contactNumber: String,
    supportEmail: String,
    about: String,
    amenities: [String],
    operatingHours: { opening: String, closing: String },
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      required: true,
      default: 'pending',
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      required: true,
      default: 'active',
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    rejectionReason: String,
  },
  { timestamps: true },
)

export const theatreRoles = ['owner', 'admin', 'manager'] as const
const member = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    theatre: { type: Schema.Types.ObjectId, ref: 'Theatre', required: true },
    role: { type: String, enum: theatreRoles, required: true },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      required: true,
      default: 'active',
    },
  },
  { timestamps: true },
)
member.index({ user: 1, theatre: 1 }, { unique: true })
member.index({ theatre: 1, status: 1 })
export const Theatre = model('Theatre', theatre)
export const TheatreMember = model('TheatreMember', member)
