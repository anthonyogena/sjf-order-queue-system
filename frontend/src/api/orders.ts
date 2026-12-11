import type {
  ApiErrorPayload,
  CheckoutRequestPayload,
  CheckoutResponse,
  CreateOrderRequest,
  Order,
  OrderStatus,
  QueueMetrics,
} from '../types/order'
import { getStaffToken, notifyStaffAuthExpired } from '../utils/auth'

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api'
).replace(/\/+$/, '')

export class ApiError extends Error {
  readonly status: number
  readonly payload?: Partial<ApiErrorPayload>

  constructor(
    message: string,
    status: number,
    payload?: Partial<ApiErrorPayload>,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }
}

export async function parseErrorResponse(res: Response): Promise<ApiError> {
  let payload: Partial<ApiErrorPayload> | undefined

  try {
    const data: unknown = await res.json()
    if (typeof data === 'object' && data !== null) {
      payload = data as Partial<ApiErrorPayload>
    }
  } catch {
    // Response body is not JSON; fall back to HTTP status details.
  }

  const status = typeof payload?.status === 'number' ? payload.status : res.status
  const message =
    typeof payload?.message === 'string' && payload.message.length > 0
      ? payload.message
      : res.statusText || `Request failed with status ${status}`

  return new ApiError(message, status, payload)
}

function cleanValidationMessage(raw: string): string {
  const parts = raw
    .split('|')
    .map((part) => part.replace(/^[a-zA-Z0-9_.[\]]+:\s*/, '').trim())
    .filter((part) => part.length > 0)
  return parts.length > 0 ? parts.join(' ') : 'Check your job inputs and try again.'
}

export function getApiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 400) {
      return cleanValidationMessage(error.message)
    }
    if (error.status === 401) {
      return 'Staff authentication required or expired. Please sign in again.'
    }
    if (error.status === 404) {
      return 'That job ticket could not be found. Refresh the queue to see active jobs.'
    }
    if (error.status === 409) {
      return `${error.message} The queue has been refreshed.`
    }
    if (error.status >= 500) {
      return 'The lab queue server encountered an unexpected error. Wait a moment and retry.'
    }
    return error.message
  }
  return 'Unable to reach the lab queue service. Check that the backend is running and try again.'
}

interface RequestOptions extends RequestInit {
  requireAuth?: boolean
}

async function request<T>(
  path: string,
  options?: RequestOptions,
): Promise<T> {
  const { requireAuth = false, ...init } = options ?? {}
  const headers = new Headers(init.headers)
  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json')
  }
  if (requireAuth) {
    const token = getStaffToken()
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`)
    }
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  })

  if (!res.ok) {
    if (res.status === 401 && requireAuth) {
      notifyStaffAuthExpired()
    }
    throw await parseErrorResponse(res)
  }

  return (await res.json()) as T
}

export function createOrder(payload: CreateOrderRequest): Promise<Order> {
  return request<Order>('/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function checkoutOrders(
  payload: CheckoutRequestPayload,
  files: File[],
): Promise<CheckoutResponse> {
  const formData = new FormData()
  formData.append('payload', JSON.stringify(payload))
  for (const file of files) {
    formData.append('files', file, file.name)
  }

  return request<CheckoutResponse>('/orders/checkout', {
    method: 'POST',
    body: formData,
  })
}

export function listOrders(status?: OrderStatus): Promise<Order[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : ''
  return request<Order[]>(`/orders${query}`)
}

export function getOrderQueue(): Promise<Order[]> {
  return request<Order[]>('/orders/queue')
}

export function cancelOrder(id: number): Promise<Order> {
  return request<Order>(`/orders/${id}/cancel`, {
    method: 'PATCH',
    requireAuth: true,
  })
}

export function startOrder(id: number): Promise<Order> {
  return request<Order>(`/orders/${id}/start`, {
    method: 'PATCH',
    requireAuth: true,
  })
}

export function completeOrder(id: number): Promise<Order> {
  return request<Order>(`/orders/${id}/complete`, {
    method: 'PATCH',
    requireAuth: true,
  })
}

export function pickupOrder(id: number): Promise<Order> {
  return request<Order>(`/orders/${id}/pickup`, {
    method: 'PATCH',
    requireAuth: true,
  })
}

export function failedPickupOrder(id: number): Promise<Order> {
  return request<Order>(`/orders/${id}/failed-pickup`, {
    method: 'PATCH',
    requireAuth: true,
  })
}

export interface UpdateOrderQuotePayload {
  quotedPricePhp: number
  burstTimeMinutes?: number
}

export function updateOrderQuote(
  id: number,
  payload: UpdateOrderQuotePayload,
): Promise<Order> {
  return request<Order>(`/orders/${id}/quote`, {
    method: 'PATCH',
    requireAuth: true,
    body: JSON.stringify(payload),
  })
}

export function getArchivedOrders(): Promise<Order[]> {
  return request<Order[]>('/orders/archive')
}

function parseFilenameFromDisposition(
  headerValue: string | null,
  fallback: string,
): string {
  if (!headerValue) {
    return fallback
  }
  const utf8Match = /filename\*=UTF-8''([^;\s]+)/i.exec(headerValue)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1])
    } catch {
      return utf8Match[1]
    }
  }
  const quotedMatch = /filename="([^"]+)"/i.exec(headerValue)
  if (quotedMatch?.[1]) {
    return quotedMatch[1]
  }
  const bareMatch = /filename=([^;\s]+)/i.exec(headerValue)
  return bareMatch?.[1] ?? fallback
}

export async function downloadOrderFile(
  id: number,
  fallbackFilename?: string | null,
): Promise<void> {
  const headers = new Headers()
  const token = getStaffToken()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const res = await fetch(`${API_BASE_URL}/orders/${id}/file`, {
    method: 'GET',
    headers,
  })

  if (!res.ok) {
    if (res.status === 401) {
      notifyStaffAuthExpired()
    }
    throw await parseErrorResponse(res)
  }

  const blob = await res.blob()
  const filename = parseFilenameFromDisposition(
    res.headers.get('Content-Disposition'),
    fallbackFilename || `order-${id}-file`,
  )

  const objectUrl = URL.createObjectURL(blob)
  try {
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = filename
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    link.remove()
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
    return false
  }
  return failureCount < 1
}

export function getQueueMetrics(): Promise<QueueMetrics> {
  return request<QueueMetrics>('/orders/metrics')
}
