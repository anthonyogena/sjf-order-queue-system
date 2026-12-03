import type { Order } from '../types/order'

export function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 1,
    customerName: 'Station Guest',
    orderItems: ['lab_report_2p.pdf (Document Print)'],
    estimatedPrepTime: 4,
    status: 'PENDING',
    waitingSeconds: 0,
    priorityScore: 4,
    createdAt: '2026-12-03T10:00:00',
    startedAt: null,
    completedAt: null,
    ...overrides,
  }
}
