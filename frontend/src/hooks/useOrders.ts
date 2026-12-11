import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import {
  cancelOrder,
  checkoutOrders,
  completeOrder,
  createOrder,
  failedPickupOrder,
  getArchivedOrders,
  getOrderQueue,
  getQueueMetrics,
  listOrders,
  pickupOrder,
  startOrder,
  updateOrderQuote,
  type UpdateOrderQuotePayload,
} from '../api/orders'
import type { ApiError } from '../api/orders'
import type {
  CheckoutRequestPayload,
  CheckoutResponse,
  CreateOrderRequest,
  Order,
  OrderStatus,
  QueueMetrics,
} from '../types/order'
import { withoutOrder } from '../utils/orders'

const STATUS_POLL_INTERVAL: Partial<Record<OrderStatus, number>> = {
  IN_PROGRESS: 3000,
  COMPLETED: 5000,
}

export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (status?: OrderStatus) =>
    status ? ([...orderKeys.lists(), status] as const) : orderKeys.lists(),
  queue: () => [...orderKeys.all, 'queue'] as const,
  archive: () => [...orderKeys.all, 'archive'] as const,
  metrics: () => [...orderKeys.all, 'metrics'] as const,
}

export function usePendingQueue() {
  return useQuery<Order[], ApiError | Error>({
    queryKey: orderKeys.queue(),
    queryFn: getOrderQueue,
    refetchInterval: 3000,
  })
}

export function useOrdersByStatus(status: OrderStatus) {
  return useQuery<Order[], ApiError | Error>({
    queryKey: orderKeys.list(status),
    queryFn: () => listOrders(status),
    refetchInterval: STATUS_POLL_INTERVAL[status],
  })
}

export function useQueueMetrics() {
  return useQuery<QueueMetrics, ApiError | Error>({
    queryKey: orderKeys.metrics(),
    queryFn: getQueueMetrics,
    refetchInterval: 3000,
  })
}

export function useArchivedOrders() {
  return useQuery<Order[], ApiError | Error>({
    queryKey: orderKeys.archive(),
    queryFn: getArchivedOrders,
    refetchInterval: 5000,
  })
}

export function removeOrderFromListCaches(
  queryClient: QueryClient,
  orderId: number,
): void {
  queryClient.setQueryData<Order[]>(orderKeys.queue(), (orders) =>
    withoutOrder(orders, orderId),
  )
  queryClient.setQueriesData<Order[]>({ queryKey: orderKeys.lists() }, (orders) =>
    withoutOrder(orders, orderId),
  )
}

function useOrderAction(mutationFn: (id: number) => Promise<Order>) {
  const queryClient = useQueryClient()

  return useMutation<Order, ApiError | Error, number>({
    mutationFn,
    onSuccess: (order) => {
      removeOrderFromListCaches(queryClient, order.id)
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.all })
    },
  })
}

export function useCreateOrder() {
  const queryClient = useQueryClient()

  return useMutation<Order, ApiError | Error, CreateOrderRequest>({
    mutationFn: createOrder,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.all })
    },
  })
}

export interface CheckoutMutationVariables {
  payload: CheckoutRequestPayload
  files: File[]
}

export function useCheckoutOrders() {
  const queryClient = useQueryClient()

  return useMutation<CheckoutResponse, ApiError | Error, CheckoutMutationVariables>({
    mutationFn: ({ payload, files }) => checkoutOrders(payload, files),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.all })
    },
  })
}

export function useStartOrder() {
  return useOrderAction(startOrder)
}

export function useCompleteOrder() {
  return useOrderAction(completeOrder)
}

export function useCancelOrder() {
  return useOrderAction(cancelOrder)
}

export function usePickupOrder() {
  return useOrderAction(pickupOrder)
}

export function useFailedPickupOrder() {
  return useOrderAction(failedPickupOrder)
}

export interface UpdateOrderQuoteVariables {
  id: number
  payload: UpdateOrderQuotePayload
}

export function useUpdateOrderQuote() {
  const queryClient = useQueryClient()

  return useMutation<Order, ApiError | Error, UpdateOrderQuoteVariables>({
    mutationFn: ({ id, payload }) => updateOrderQuote(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderKeys.all })
    },
  })
}
