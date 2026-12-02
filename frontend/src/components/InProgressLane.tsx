import { useQuery } from '@tanstack/react-query'
import { useCallback, useRef, useState } from 'react'
import { getApiErrorMessage, listOrders } from '../api/orders'
import {
  orderKeys,
  useCompleteOrder,
  useOrdersByStatus,
} from '../hooks/useOrders'
import { ErrorBanner } from './ErrorBanner'
import { OrderTicket } from './OrderTicket'

const IN_PROGRESS_SKELETON = (
  <div
    aria-busy="true"
    aria-label="Loading in-progress orders"
    className="space-y-2.5"
  >
    {[0, 1].map((item) => (
      <div
        key={item}
        className="motion-safe:animate-pulse rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3"
      >
        <div className="h-3.5 w-10 rounded bg-[var(--bg-subtle)]" />
        <div className="mt-2 h-4 w-28 rounded bg-[var(--bg-subtle)]" />
        <div className="mt-1.5 h-3 w-full rounded bg-[var(--bg-subtle)]" />
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] pt-2">
          <div className="h-6 rounded bg-[var(--bg-subtle)]" />
          <div className="h-6 rounded bg-[var(--bg-subtle)]" />
        </div>
      </div>
    ))}
  </div>
)

export function InProgressCount() {
  const { data: count = 0 } = useQuery({
    queryKey: orderKeys.list('IN_PROGRESS'),
    queryFn: () => listOrders('IN_PROGRESS'),
    select: (orders) => orders.length,
  })

  return <>{count}</>
}

export function InProgressLane() {
  const {
    data: orders,
    error: queryError,
    isPending,
    isError: isQueryError,
    isFetching,
    errorUpdatedAt,
    refetch,
  } = useOrdersByStatus('IN_PROGRESS')

  const { mutate: completeMutate } = useCompleteOrder()

  const [pendingIds, setPendingIds] = useState<Record<number, true>>({})
  const pendingIdsRef = useRef(new Set<number>())
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [dismissedQueryErrorAt, setDismissedQueryErrorAt] = useState<
    number | null
  >(null)

  const handleComplete = useCallback(
    (orderId: number) => {
      if (pendingIdsRef.current.has(orderId)) {
        return
      }

      pendingIdsRef.current.add(orderId)
      setMutationError(null)
      setPendingIds((prev) => ({ ...prev, [orderId]: true }))

      completeMutate(orderId, {
        onError: (err) => {
          setMutationError(getApiErrorMessage(err))
        },
        onSettled: () => {
          pendingIdsRef.current.delete(orderId)
          setPendingIds((prev) => {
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
    [completeMutate],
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
          message={getApiErrorMessage(queryError)}
          onRetry={handleRetry}
          isRetrying={isFetching}
          onDismiss={orders ? handleDismissQueryError : undefined}
        />
      ) : null}

      {isPending ? (
        IN_PROGRESS_SKELETON
      ) : orders && orders.length > 0 ? (
        <ol role="list" className="m-0 list-none space-y-2.5 p-0">
          {orders.map((order) => (
            <li key={order.id}>
              <OrderTicket
                order={order}
                pendingAction={pendingIds[order.id] ? 'complete' : null}
                onComplete={handleComplete}
              />
            </li>
          ))}
        </ol>
      ) : !isQueryError ? (
        <div className="rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-10 text-center text-xs text-[var(--ink-muted)]">
          Orders currently in preparation will appear here.
        </div>
      ) : null}
    </div>
  )
}
