export type OrderStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'

export interface Order {
  id: number
  customerName: string
  orderItems: string[]
  estimatedPrepTime: number
  status: OrderStatus
  createdAt: string
  startedAt: string | null
  completedAt: string | null
  waitingSeconds: number
  priorityScore: number
}

export interface CreateOrderRequest {
  customerName: string
  orderItems: string[]
  estimatedPrepTime: number
}

export interface QueueMetrics {
  pendingCount: number
  inProgressCount: number
  completedCount: number
  averageWaitMinutes: number
  averageTurnaroundMinutes: number
}

export interface ApiErrorPayload {
  timestamp: string
  status: number
  error: string
  message: string
  path: string
}
