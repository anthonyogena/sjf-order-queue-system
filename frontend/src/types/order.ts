export type OrderStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export interface Order {
  id: number
  customerName: string
  items: string
  estimatedPrepTimeMinutes: number
  status: OrderStatus
  waitSeconds: number
  priorityScore: number
  createdAt: string
  startedAt: string | null
  completedAt: string | null
}

export interface CreateOrderRequest {
  customerName: string
  items: string
  estimatedPrepTimeMinutes: number
}

export interface QueueMetrics {
  pendingCount: number
  inProgressCount: number
  completedCount: number
  averageWaitTimeSeconds: number
  averageTurnaroundTimeSeconds: number
}

export interface ApiErrorPayload {
  timestamp: string
  status: number
  error: string
  message: string
  path: string
}
