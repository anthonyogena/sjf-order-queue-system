import { useQuery } from '@tanstack/react-query'
import { memo, useMemo, useState } from 'react'
import { listOrders } from '../api/orders'
import { CATEGORY_THEME, extractOrderCategories } from '../data/labPresets'
import { orderKeys, useOrdersByStatus } from '../hooks/useOrders'
import type { Order } from '../types/order'
import { formatMmSs, formatTimestamp } from '../utils/formatters'
import { CategoryBadge } from './CategoryBadge'

const DEFAULT_COMPLETED_LIMIT = 10

const COMPLETED_SKELETON = (
  <div role="status" aria-busy="true" className="space-y-2.5">
    <span className="visually-hidden">Loading completed jobs</span>
    {[0, 1, 2].map((item) => (
      <div
        key={item}
        className="motion-safe:animate-pulse rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="h-3.5 w-16 rounded bg-[var(--bg-track)]" />
          <div className="h-3.5 w-16 rounded bg-[var(--bg-track)]" />
        </div>
        <div className="mt-2 h-3 w-4/5 rounded bg-[var(--bg-track)]" />
        <div className="mt-2.5 h-3 w-28 rounded bg-[var(--bg-track)]" />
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
  const categories = extractOrderCategories(order.orderItems)
  const singleCategory = categories.length === 1 ? categories[0] : null
  const leftAccent = singleCategory
    ? CATEGORY_THEME[singleCategory].leftAccentClass
    : ''

  return (
    <article
      className={`min-w-0 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3 ${leftAccent}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[var(--ink-primary)]">
          Ticket #{order.id}
        </h3>
        <span className="min-w-0 max-w-full truncate text-xs font-medium text-[var(--ink-muted)]">
          {order.customerName}
        </span>
      </div>

      {categories.length > 0 ? (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {categories.map((cat) => (
            <CategoryBadge key={cat} category={cat} />
          ))}
        </div>
      ) : null}

      <ul
        role="list"
        className="mt-1.5 m-0 list-none space-y-0.5 p-0 text-xs leading-relaxed text-[var(--ink-primary)]"
      >
        {order.orderItems.map((item, idx) => (
          <li key={`${order.id}-item-${idx}`} className="wrap-anywhere">
            {item}
          </li>
        ))}
      </ul>

      <dl className="mt-2.5 grid grid-cols-2 gap-x-2 gap-y-1.5 border-t border-[var(--border-hairline)] pt-2 text-xs">
        <div className="min-w-0">
          <dt className="text-[11px] text-[var(--ink-muted)]">Est. Duration</dt>
          <dd className="font-mono font-medium tabular-nums text-[var(--ink-primary)]">
            {order.estimatedPrepTime} min
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] text-[var(--ink-muted)]">Wait</dt>
          <dd className="font-mono font-medium tabular-nums text-[var(--ink-primary)]">
            {formatMmSs(order.waitingSeconds)}
          </dd>
        </div>
        <div className="col-span-2 flex items-baseline justify-between gap-2 border-t border-[var(--border-hairline)] pt-1.5">
          <dt className="text-[11px] text-[var(--ink-muted)]">Completed</dt>
          <dd className="font-mono font-medium tabular-nums text-[var(--ink-primary)]">
            {formatTimestamp(order.completedAt)}
          </dd>
        </div>
      </dl>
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
    isPending,
    isError: isQueryError,
  } = useOrdersByStatus('COMPLETED')

  const [showAll, setShowAll] = useState(false)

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

  const visibleOrders = showAll
    ? sortedOrders
    : sortedOrders.slice(0, DEFAULT_COMPLETED_LIMIT)

  return (
    <div className="flex flex-col gap-3">
      {isPending ? (
        COMPLETED_SKELETON
      ) : visibleOrders.length > 0 ? (
        <>
          <ol role="list" className="m-0 list-none space-y-2.5 p-0">
            {visibleOrders.map((order) => (
              <li key={order.id}>
                <CompletedOrderRow order={order} />
              </li>
            ))}
          </ol>

          {sortedOrders.length > DEFAULT_COMPLETED_LIMIT ? (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="touch-target inline-flex w-full items-center justify-center rounded border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-control-hover)] hover:bg-[var(--bg-subtle)]"
            >
              {showAll
                ? `Show recent ${DEFAULT_COMPLETED_LIMIT}`
                : `Show all (${sortedOrders.length})`}
            </button>
          ) : null}
        </>
      ) : !isQueryError ? (
        <div className="rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-10 text-center text-xs text-[var(--ink-muted)]">
          Completed print, 3D printing, and CNC jobs ready for student pickup
          will appear here.
        </div>
      ) : (
        <div className="rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-10 text-center text-xs text-[var(--ink-muted)]">
          Waiting for connection to restore.
        </div>
      )}
    </div>
  )
}
