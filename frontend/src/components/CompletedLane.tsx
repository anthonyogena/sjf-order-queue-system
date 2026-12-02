import { useQuery } from '@tanstack/react-query'
import { memo, useCallback, useMemo, useState } from 'react'
import { getApiErrorMessage, listOrders } from '../api/orders'
import { orderKeys, useOrdersByStatus } from '../hooks/useOrders'
import type { Order } from '../types/order'
import { formatTimestamp } from '../utils/formatters'
import { ErrorBanner } from './ErrorBanner'

const COMPLETED_SKELETON = (
  <div
    aria-busy="true"
    aria-label="Loading completed orders"
    className="divide-y divide-[var(--border-hairline)]"
  >
    {[0, 1, 2].map((item) => (
      <div
        key={item}
        className="motion-safe:animate-pulse py-2.5 first:pt-0 last:pb-0"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="h-3.5 w-10 rounded bg-[var(--bg-subtle)]" />
          <div className="h-3.5 w-16 rounded bg-[var(--bg-subtle)]" />
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <div className="h-4 w-24 rounded bg-[var(--bg-subtle)]" />
          <div className="h-3.5 w-8 rounded bg-[var(--bg-subtle)]" />
        </div>
        <div className="mt-1.5 h-3 w-4/5 rounded bg-[var(--bg-subtle)]" />
      </div>
    ))}
  </div>
)

function parseTimestamp(iso: string | null): number {
  if (!iso) {
    return Number.NEGATIVE_INFINITY
  }
  const ms = Date.parse(iso)
  return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms
}

const CompletedOrderRow = memo(function CompletedOrderRow({
  order,
}: {
  order: Order
}) {
  return (
    <article className="py-2.5 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs font-semibold tabular-nums text-[var(--ink-muted)]">
          #{order.id}
        </span>
        <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
          {formatTimestamp(order.completedAt)}
        </span>
      </div>
      <div className="mt-0.5 flex items-baseline justify-between gap-2">
        <h3 className="truncate text-sm font-medium text-[var(--ink-primary)]">
          {order.customerName}
        </h3>
        <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--ink-muted)]">
          {order.estimatedPrepTimeMinutes}m
        </span>
      </div>
      <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-muted)] break-words">
        {order.items}
      </p>
    </article>
  )
})

export function CompletedCount() {
  const { data: count = 0 } = useQuery({
    queryKey: orderKeys.list('COMPLETED'),
    queryFn: () => listOrders('COMPLETED'),
    select: (orders) => orders.length,
  })

  return <>{count}</>
}

export function CompletedLane() {
  const {
    data: orders,
    error: queryError,
    isPending,
    isError: isQueryError,
    isFetching,
    errorUpdatedAt,
    refetch,
  } = useOrdersByStatus('COMPLETED')

  const [dismissedQueryErrorAt, setDismissedQueryErrorAt] = useState<
    number | null
  >(null)

  const sortedOrders = useMemo(() => {
    if (!orders || orders.length === 0) {
      return []
    }
    return [...orders].sort((a, b) => {
      const aTime = parseTimestamp(a.completedAt)
      const bTime = parseTimestamp(b.completedAt)
      if (aTime !== bTime) {
        return bTime - aTime
      }
      return b.id - a.id
    })
  }, [orders])

  const handleRetry = useCallback(() => {
    setDismissedQueryErrorAt(null)
    void refetch()
  }, [refetch])

  const handleDismissQueryError = useCallback(() => {
    setDismissedQueryErrorAt(errorUpdatedAt)
  }, [errorUpdatedAt])

  const showQueryError =
    isQueryError &&
    queryError !== null &&
    dismissedQueryErrorAt !== errorUpdatedAt

  return (
    <div className="flex flex-col gap-3">
      {showQueryError ? (
        <ErrorBanner
          message={getApiErrorMessage(queryError)}
          onRetry={handleRetry}
          isRetrying={isFetching}
          onDismiss={orders ? handleDismissQueryError : undefined}
        />
      ) : null}

      {isPending ? (
        COMPLETED_SKELETON
      ) : sortedOrders.length > 0 ? (
        <ol
          role="list"
          className="m-0 list-none divide-y divide-[var(--border-hairline)] p-0"
        >
          {sortedOrders.map((order) => (
            <li key={order.id}>
              <CompletedOrderRow order={order} />
            </li>
          ))}
        </ol>
      ) : !isQueryError ? (
        <div className="rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-10 text-center text-xs text-[var(--ink-muted)]">
          Completed orders will appear here.
        </div>
      ) : null}
    </div>
  )
}
