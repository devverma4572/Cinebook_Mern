const base = import.meta.env.VITE_API_BASE_URL || '/api/v1'

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function apiClient<T>(
  path: string,
  body?: object,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = body ? 'POST' : 'GET',
): Promise<T> {
  const response = await fetch(base + path, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
  const result = await response.json().catch(() => null)
  if (
    !response.ok ||
    !result ||
    typeof result !== 'object' ||
    !('data' in result)
  ) {
    throw new ApiError(
      response.status,
      result?.error || 'Service unavailable. Please try again.',
    )
  }
  return result.data
}
