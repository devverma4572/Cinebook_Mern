import type { ErrorRequestHandler } from 'express'
import { ZodError } from 'zod'

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export const handleError: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err)
  if (err instanceof HttpError)
    res.status(err.status).json({ error: err.message })
  else if (err?.name === 'VersionError' || err?.code === 11000)
    res
      .status(409)
      .json({
        error: 'Duplicate record or conflicting revision. Refresh and retry.',
      })
  else if (err instanceof ZodError)
    res.status(400).json({
      error:
        'Invalid request. Check ' +
        (err.issues[0]?.path.join('.') || 'submitted fields'),
    })
  else if (err?.type === 'entity.too.large')
    res.status(413).json({ error: 'Request too large' })
  else if (err?.type === 'entity.parse.failed')
    res.status(400).json({ error: 'Invalid JSON' })
  else if (err?.status === 415)
    res.status(415).json({ error: 'Unsupported encoding' })
  else {
    console.error('Request failed')
    res.status(500).json({ error: 'Internal server error' })
  }
}
