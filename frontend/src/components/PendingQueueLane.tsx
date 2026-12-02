import { useQuery } from '@tanstack/react-query'
import { useCallback, useRef, useState } from 'react'
import { ApiError, getOrderQueue } from '../api/orders'
import {
  orderKeys,
  useCancelOrder,
  usePendingQueue,
  useStartOrder,
} from '../hooks/useOrders'
import { ErrorBanner } from './ErrorBanner'
import { OrderTicket, type OrderTicketPendingAction } from './OrderTicket'

const PENDING_SKELETON = (
  <div
    aria-busy="true"
    aria-label="Loading pending orders"
    className="space-y-2.5"
  >
    {[0, 1, 2].map((item) => (
      <div
        key={item}
        className="motion-safe:animate-pulse rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3"
      >
        <div className="flex items-center gap-2">
          <div className="h-3.5 w-10 rounded bg-[var(--bg-subtle)]" />
          {item === 0 ? (
            <div className="h-3.5 w-10 rounded bg-[var(--bg-subtle)]" />
          ) : null}
        </div>
        <div className="mt-2 h-4 w-28 rounded bg-[var(--bg-subtle)]" />
        <div className="mt-1.5 h-3 w-full rounded bg-[var(--bg-subtle)]" />
        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[var(--border-hairline)] pt-2">
          <div className="h-6 rounded bg-[var(--bg-subtle)]" />
          <div className="h-6 rounded bg-[var(--bg-subtle)]" />
          <div className="h-6 rounded bg-[var(--bg-subtle)]" />
        </div>
      </div>
    ))}
  </div>
)

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message
  }
  return 'Unable to reach the order service. Check that the backend is running and try again.'
}

export function PendingQueueCount() {
  const { data: count = 0 } = useQuery({
    queryKey: orderKeys.queue(),
    queryFn: getOrderQueue,
    select: (orders) => orders.length,
  })

  return <>{count}</>
}

export function PendingQueueLane() {
  const {
    data: orders,
    error: queryError,
    isPending,
    isError: isQueryError,
    isFetching,
    errorUpdatedAt,
    refetch,
  } = usePendingQueue()

  const { mutate: startMutate } = useStartOrder()
  const { mutate: cancelMutate } = useCancelOrder()

  const [pendingActions, setPendingActions] = useState<
    Record<number, OrderTicketPendingAction>
  >({})
  const pendingIdsRef = useRef(new Set<number>())
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [dismissedQueryErrorAt, setDismissedQueryErrorAt] = useState<
    number | null
  >(null)

  const runOrderAction = useCallback(
    (
      orderId: number,
      action: OrderTicketPendingAction,
      mutate: (
        id: number,
        options: {
          onError: (err: Error) => void
          onSettled: () => void
        },
      ) => void,
    ) => {
      if (pendingIdsRef.current.has(orderId)) {
        return
      }

      pendingIdsRef.current.add(orderId)
      setMutationError(null)
      setPendingActions((prev) => ({ ...prev, [orderId]: action }))

      mutate(orderId, {
        onError: (err) => {
          setMutationError(getErrorMessage(err))
        },
        onSettled: () => {
          pendingIdsRef.current.delete(orderId)
          setPendingActions((prev) => {
            if (!(orderId in prev)) {
              return prev
            }
            const next = { ...prev }
            delete next[orderId]
            return next
          })
        },
      })
    },
    [],
  )

  const handleStart = useCallback(
    (orderId: number) => runOrderAction(orderId, 'start', startMutate),
    [runOrderAction, startMutate],
  )

  const handleCancel = useCallback(
    (orderId: number) => runOrderAction(orderId, 'cancel', cancelMutate),
    [runOrderAction, cancelMutate],
  )

  const handleRetry = useCallback(() => {
    setDismissedQueryErrorAt(null)
    void refetch()
  }, [refetch])

  const handleDismissQueryError = useCallback(() => {
    setDismissedQueryErrorAt(errorUpdatedAt)
  }, [errorUpdatedAt])

  const handleDismissMutationError = useCallback(() => {
    setMutationError(null)
  }, [])

  const showQueryError =
    isQueryError &&
    queryError !== null &&
    dismissedQueryErrorAt !== errorUpdatedAt

  return (
    <div className="flex flex-col gap-3">
      {mutationError ? (
        <ErrorBanner
          message={mutationError}
          onDismiss={handleDismissMutationError}
        />
      ) : null}

      {showQueryError ? (
        <ErrorBanner
          message={getErrorMessage(queryError)}
          onRetry={handleRetry}
          isRetrying={isFetching}
          onDismiss={orders ? handleDismissQueryError : undefined}
        />
      ) : null}

      {isPending ? (
        PENDING_SKELETON
      ) : orders && orders.length > 0 ? (
        <ol role="list" className="m-0 list-none space-y-2.5 p-0">
          {orders.map((order, index) => (
            <li key={order.id}>
              <OrderTicket
                order={order}
                isTopPriority={index === 0}
                pendingAction={pendingActions[order.id] ?? null}
                onStart={handleStart}
                onCancel={handleCancel}
              />
            </li>
          ))}
        </ol>
      ) : !isQueryError ? (
        <div className="rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-10 text-center text-xs text-[var(--ink-muted)]">
          No pending orders in queue. New POS orders will appear here ranked by
          SJF + aging priority.
        </div>
      ) : null}
    </div>
  )
}
