import type { Order } from '../types/order'

export function withoutOrder(
  orders: Order[] | undefined,
  orderId: number,
): Order[] | undefined {
  return orders?.filter((order) => order.id !== orderId)
}
