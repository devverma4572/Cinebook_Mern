import { Auditorium } from '../modules/auditoriums/auditorium.model.js'
import {
  SeatLayout,
  SeatLayoutTemplate,
} from '../modules/seat-layouts/layout.model.js'
import mongoose from 'mongoose'
import { User } from '../modules/users/user.model.js'
import { Theatre, TheatreMember } from '../modules/theatres/theatre.model.js'

export const ready = () => mongoose.connection.readyState === 1
export const disconnect = () => mongoose.disconnect()

export async function connect(uri: string) {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
    await Promise.all([
      User.init(),
      Auditorium.init(),
      SeatLayout.init(),
      SeatLayoutTemplate.init(),
      Theatre.init(),
      TheatreMember.init(),
    ])
    console.info('MongoDB ready')
  } catch {
    await disconnect()
    throw new Error('Database initialization failed')
  }
}
