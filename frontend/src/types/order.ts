export type OrderStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'PICKED_UP'
  | 'FAILED_PICKUP'
  | 'CANCELLED'

export type ApiJobCategory =
  | 'DOCUMENT_PRINT'
  | 'PHOTO_BATCH'
  | 'THREE_D_PRINT'
  | 'CNC_MILLING'

export interface Order {
  id: number
  customerName: string
  orderItems: string[]
  estimatedPrepTime: number
  status: OrderStatus
  createdAt: string
  startedAt: string | null
  completedAt: string | null
  startedBy?: string | null
  completedBy?: string | null
  cancelledBy?: string | null
  category?: ApiJobCategory | null
  specsSummary?: string | null
  price?: number | null
  batchCode?: string | null
  originalFileName?: string | null
  hasFile?: boolean
  pickedUpAt?: string | null
  pickedUpBy?: string | null
  failedPickupAt?: string | null
  failedPickupBy?: string | null
  waitingSeconds: number
  priorityScore: number
}

export interface CreateOrderRequest {
  customerName: string
  orderItems: string[]
  estimatedPrepTime: number
}

export interface CheckoutItemPayload {
  title: string
  category: ApiJobCategory
  specsSummary: string
  estimatedPrepTime: number
  price: number
  fileIndex: number | null
}

export interface CheckoutRequestPayload {
  customerName: string
  items: CheckoutItemPayload[]
}

export interface CheckoutTicket {
  order: Order
  queuePosition: number
}

export interface CheckoutResponse {
  batchCode: string
  customerName: string
  totalPrice: number
  totalEstimatedMinutes: number
  tickets: CheckoutTicket[]
}

export interface QueueMetrics {
  pendingCount: number
  inProgressCount: number
  completedCount: number
  pickedUpCount?: number
  averageWaitMinutes: number
  averageTurnaroundMinutes: number
  averageWaitingTimeSeconds?: number
  averageTurnaroundTimeSeconds?: number
  collectedRevenuePhp?: number
  totalRevenuePhp?: number
}

export interface ApiErrorPayload {
  timestamp: string
  status: number
  error: string
  message: string
  path: string
}

export interface StaffLoginRequest {
  staffId: string
  passcode: string
}

export interface StaffLoginResponse {
  token: string
  staffId: string
  role: string
}

export interface StaffSession {
  token: string
  staffId: string
  role: string
}
