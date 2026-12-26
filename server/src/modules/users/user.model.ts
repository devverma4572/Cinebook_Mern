import { Schema, model } from 'mongoose'

export const platformRoles = ['user', 'platform_admin'] as const
const schema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    passwordHash: { type: String, required: true, select: false },
    platformRole: {
      type: String,
      enum: platformRoles,
      default: 'user',
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'disabled'],
      default: 'active',
      required: true,
    },
    lastSignInAt: Date,
  },
  { timestamps: true },
)
export const User = model('User', schema)
