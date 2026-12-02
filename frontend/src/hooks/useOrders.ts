import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  cancelOrder,
  createOrder,
  getOrderQueue,
  startOrder,
} from '../api/orders'
import type { ApiError } from '../api/orders'
import type { CreateOrderRequest, Order, OrderStatus } from '../types/order'

export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (status?: OrderStatus) =>
    status ? ([...orderKeys.lists(), status] as const) : orderKeys.lists(),
  queue: () => [...orderKeys.all, 'queue'] as const,
  metrics: () => [...orderKeys.all, 'metrics'] as const,
  detail: (id: number) => [...orderKeys.all, 'detail', id] as const,
}

export function usePendingQueue() {
  return useQuery<Order[], ApiError | Error>({
    queryKey: orderKeys.queue(),
    queryFn: getOrderQueue,
    refetchInterval: 3000,
  })
}

function useOrderAction(mutationFn: (id: number) => Promise<Order>) {
  const queryClient = useQueryClient()

  return useMutation<Order, ApiError | Error, number>({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.all }),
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

export function useStartOrder() {
  return useOrderAction(startOrder)
}

export function useCancelOrder() {
  return useOrderAction(cancelOrder)
}
