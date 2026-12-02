import type {
  ApiErrorPayload,
  CreateOrderRequest,
  Order,
  OrderStatus,
  QueueMetrics,
} from '../types/order'

const API_BASE_URL = (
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

async function parseErrorResponse(res: Response): Promise<ApiError> {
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

export function getApiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message
  }
  return 'Unable to reach the order service. Check that the backend is running and try again.'
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  })

  if (!res.ok) {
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

export function listOrders(status?: OrderStatus): Promise<Order[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : ''
  return request<Order[]>(`/orders${query}`)
}

export function getOrderQueue(): Promise<Order[]> {
  return request<Order[]>('/orders/queue')
}

export function getOrder(id: number): Promise<Order> {
  return request<Order>(`/orders/${id}`)
}

export function startOrder(id: number): Promise<Order> {
  return request<Order>(`/orders/${id}/start`, { method: 'PATCH' })
}

export function completeOrder(id: number): Promise<Order> {
  return request<Order>(`/orders/${id}/complete`, { method: 'PATCH' })
}

export function cancelOrder(id: number): Promise<Order> {
  return request<Order>(`/orders/${id}/cancel`, { method: 'PATCH' })
}

export function getQueueMetrics(): Promise<QueueMetrics> {
  return request<QueueMetrics>('/orders/metrics')
}
