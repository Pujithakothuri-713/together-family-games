/**
 * Placeholder HTTP helper for a future AWS Lambda API.
 *
 * Do not call this from pages yet. There is no confirmed backend contract.
 * Base URL comes from VITE_API_BASE_URL in `.env`.
 */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''

export async function apiRequest(path, options = {}) {
  if (!API_BASE_URL) {
    throw new Error(
      'API is not configured. Set VITE_API_BASE_URL when the Lambda endpoint is ready.',
    )
  }

  const { method = 'GET', body, headers = {}, signal } = options

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    signal,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: body == null ? undefined : JSON.stringify(body),
  })

  if (!response.ok) {
    const message = `Request failed (${response.status})`
    throw new Error(message)
  }

  const contentType = response.headers.get('content-type') ?? ''
  if (contentType.includes('application/json')) {
    return response.json()
  }

  return response.text()
}
