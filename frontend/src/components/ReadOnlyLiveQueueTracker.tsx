import { CheckCircle2, Clock, Cpu } from 'lucide-react'
import { memo, useCallback, useMemo, useState } from 'react'
import { getApiErrorMessage } from '../api/orders'
import { CATEGORY_THEME, extractOrderCategories } from '../data/labPresets'
import { useOrdersByStatus, usePendingQueue } from '../hooks/useOrders'
import type { Order } from '../types/order'
import { formatMmSs, formatPhp, formatTimestamp } from '../utils/formatters'
import { fromApiCategory } from '../utils/pricing'
import type { SubmittedTicketRecord } from '../utils/storage'
import { CategoryBadge } from './CategoryBadge'
import { ErrorBanner } from './ErrorBanner'

interface ReadOnlyLiveQueueTrackerProps {
  myTickets: readonly SubmittedTicketRecord[]
  onClearMyTickets: () => void
}

function parseTimestamp(iso: string | null): number {
  if (!iso) {
    return Number.NEGATIVE_INFINITY
  }
  const ms = Date.parse(iso)
  return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms
}

const TrackerTicketCard = memo(function TrackerTicketCard({
  order,
  rank,
  isMine,
  showCompletedAt,
}: {
  order: Order
  rank?: number
  isMine: boolean
  showCompletedAt?: boolean
}) {
  const mappedCategory = fromApiCategory(order.category)
  const categories = mappedCategory
    ? [mappedCategory]
    : extractOrderCategories(order.orderItems)
  const singleCategory = categories.length === 1 ? categories[0] : null
  const leftAccent =
    !isMine && singleCategory
      ? CATEGORY_THEME[singleCategory].leftAccentClass
      : ''

  return (
    <article
      className={`min-w-0 rounded-md border p-3 ${
        isMine
          ? 'border-[var(--accent-primary)] bg-[var(--bg-selected)]'
          : `border-[var(--border-hairline)] bg-[var(--bg-panel)] ${leftAccent}`
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <h4 className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[var(--ink-primary)]">
            Ticket #{order.id}
          </h4>
          {rank !== undefined ? (
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                rank === 1
                  ? 'bg-[var(--accent-primary)] text-white'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
              }`}
            >
              {rank === 1 ? '#1 Next' : `#${rank}`}
            </span>
          ) : null}
          {isMine ? (
            <span className="rounded-full border border-[var(--brand-amber)] bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
              Your Order
            </span>
          ) : null}
        </div>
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

      <p className="mt-1.5 text-xs font-medium leading-relaxed text-[var(--ink-primary)] wrap-anywhere">
        {order.orderItems.join(', ')}
      </p>

      {order.specsSummary ? (
        <p className="mt-0.5 text-[11px] leading-snug text-[var(--ink-muted)] wrap-anywhere">
          {order.specsSummary}
        </p>
      ) : null}

      <dl className="mt-2.5 grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] pt-2 text-xs">
        <div>
          <dt className="text-[11px] text-[var(--ink-muted)]">Est. Duration</dt>
          <dd className="font-mono font-medium tabular-nums text-[var(--ink-primary)]">
            {formatMmSs(order.estimatedPrepTime * 60)}
          </dd>
        </div>
        {showCompletedAt ? (
          <div>
            <dt className="text-[11px] text-[var(--ink-muted)]">Completed</dt>
            <dd className="font-mono font-medium tabular-nums text-[var(--ink-primary)]">
              {formatTimestamp(order.completedAt)}
            </dd>
          </div>
        ) : (
          <div>
            <dt className="text-[11px] text-[var(--ink-muted)]">
              Elapsed Wait
            </dt>
            <dd className="font-mono font-medium tabular-nums text-[var(--ink-primary)]">
              {formatMmSs(order.waitingSeconds)}
            </dd>
          </div>
        )}
        {showCompletedAt && typeof order.price === 'number' ? (
          <div className="col-span-2 flex items-baseline justify-between gap-2 border-t border-[var(--border-hairline)] pt-1.5">
            <dt className="text-[11px] font-medium text-[var(--ink-muted)]">
              Amount Due
            </dt>
            <dd className="font-mono text-xs font-bold tabular-nums text-[var(--brand-amber)]">
              {formatPhp(order.price)}
            </dd>
          </div>
        ) : null}
      </dl>
    </article>
  )
})

function TrackerColumn({
  title,
  emptyMessage,
  orders,
  isPending,
  isError,
  showRank,
  showCompletedAt,
  myTicketIds,
  headerClass,
  countClass,
  Icon,
}: {
  title: string
  emptyMessage: string
  orders: Order[] | undefined
  isPending: boolean
  isError: boolean
  showRank?: boolean
  showCompletedAt?: boolean
  myTicketIds: ReadonlySet<number>
  headerClass: string
  countClass: string
  Icon: typeof Clock
}) {
  return (
    <div className="flex min-h-[340px] min-w-0 flex-col overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)]">
      <div
        className={`flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-3.5 py-2.5 ${headerClass}`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Icon className="size-4 shrink-0" aria-hidden="true" />
          <h3 className="truncate text-sm font-semibold tracking-tight">
            {title}
          </h3>
        </div>
        <span
          className={`shrink-0 rounded px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${countClass}`}
        >
          {orders?.length ?? 0}
        </span>
      </div>

      <div className="flex flex-1 flex-col bg-[var(--bg-well)] p-3.5">
        {isPending ? (
          <div role="status" aria-busy="true" className="space-y-2.5">
            <span className="visually-hidden">Loading {title}</span>
            {[0, 1].map((item) => (
              <div
                key={item}
                className="motion-safe:animate-pulse rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3"
              >
                <div className="h-3.5 w-20 rounded bg-[var(--bg-track)]" />
                <div className="mt-2 h-4 w-4/5 rounded bg-[var(--bg-track)]" />
                <div className="mt-2.5 h-3 w-32 rounded bg-[var(--bg-track)]" />
              </div>
            ))}
          </div>
        ) : orders && orders.length > 0 ? (
          <ol role="list" className="m-0 list-none space-y-2.5 p-0">
            {orders.map((order, index) => (
              <li key={order.id}>
                <TrackerTicketCard
                  order={order}
                  rank={showRank ? index + 1 : undefined}
                  isMine={myTicketIds.has(order.id)}
                  showCompletedAt={showCompletedAt}
                />
              </li>
            ))}
          </ol>
        ) : !isError ? (
          <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-10 text-center text-xs text-[var(--ink-muted)]">
            {emptyMessage}
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-10 text-center text-xs text-[var(--ink-muted)]">
            Waiting for connection to restore.
          </div>
        )}
      </div>
    </div>
  )
}

export function ReadOnlyLiveQueueTracker({
  myTickets,
  onClearMyTickets,
}: ReadOnlyLiveQueueTrackerProps) {
  const pendingQuery = usePendingQueue()
  const inProgressQuery = useOrdersByStatus('IN_PROGRESS')
  const completedQuery = useOrdersByStatus('COMPLETED')

  const [dismissedAtSuccess, setDismissedAtSuccess] = useState<number | null>(
    null,
  )

  const activePending = useMemo(
    () =>
      (pendingQuery.data ?? []).filter(
        (o) => o.status !== 'PICKED_UP' && o.status !== 'CANCELLED',
      ),
    [pendingQuery.data],
  )

  const activeInProgress = useMemo(
    () =>
      (inProgressQuery.data ?? []).filter(
        (o) => o.status !== 'PICKED_UP' && o.status !== 'CANCELLED',
      ),
    [inProgressQuery.data],
  )

  const recentCompleted = useMemo(() => {
    const list = completedQuery.data
    if (!list || list.length === 0) {
      return []
    }
    return list
      .filter((o) => o.status === 'COMPLETED')
      .sort((a, b) => {
        const aTime = parseTimestamp(a.completedAt)
        const bTime = parseTimestamp(b.completedAt)
        if (aTime !== bTime) {
          return bTime - aTime
        }
        return b.id - a.id
      })
      .slice(0, 10)
  }, [completedQuery.data])

  const myTicketIds = useMemo(
    () => new Set(myTickets.map((t) => t.id)),
    [myTickets],
  )

  const statusByTicketId = useMemo(() => {
    const map = new Map<number, string>()
    activePending.forEach((o, idx) => {
      map.set(o.id, `Queued #${idx + 1}`)
    })
    activeInProgress.forEach((o) => {
      map.set(o.id, 'In Progress')
    })
    completedQuery.data
      ?.filter((o) => o.status === 'COMPLETED')
      .forEach((o) => {
        map.set(o.id, 'Ready for Pickup')
      })
    return map
  }, [activeInProgress, activePending, completedQuery.data])

  const firstError =
    pendingQuery.error ?? inProgressQuery.error ?? completedQuery.error ?? null
  const hasAnyError =
    pendingQuery.isError || inProgressQuery.isError || completedQuery.isError
  const isAnyPending =
    pendingQuery.isPending ||
    inProgressQuery.isPending ||
    completedQuery.isPending
  const latestSuccessAt = Math.max(
    pendingQuery.dataUpdatedAt,
    inProgressQuery.dataUpdatedAt,
    completedQuery.dataUpdatedAt,
  )
  const isDismissed =
    dismissedAtSuccess !== null && dismissedAtSuccess === latestSuccessAt
  const isRetrying =
    pendingQuery.isFetching ||
    inProgressQuery.isFetching ||
    completedQuery.isFetching

  const handleRetryAll = useCallback(() => {
    setDismissedAtSuccess(null)
    void Promise.all([
      pendingQuery.refetch(),
      inProgressQuery.refetch(),
      completedQuery.refetch(),
    ])
  }, [completedQuery, inProgressQuery, pendingQuery])

  return (
    <section
      aria-labelledby="live-queue-tracker-heading"
      className="flex flex-col gap-2.5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="live-queue-tracker-heading"
          className="text-sm font-semibold tracking-tight text-[var(--ink-primary)] sm:text-base"
        >
          Live Order Queue
        </h2>
      </div>

      {myTickets.length > 0 ? (
        <div
          aria-label="Your recent tickets"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-selected)] px-3.5 py-2 text-xs"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--ink-primary)]">
              Your Orders:
            </span>
            <ul role="list" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {myTickets.map((ticket) => {
                const liveStatus = statusByTicketId.get(ticket.id)
                const isReady = liveStatus === 'Ready for Pickup'
                return (
                  <li
                    key={ticket.id}
                    className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                      isReady
                        ? 'border-[var(--status-completed-border)] bg-[var(--status-completed-bg)] font-semibold text-[var(--status-completed-ink)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--ink-primary)]'
                    }`}
                  >
                    <span>#{ticket.id}</span>
                    {ticket.category ? (
                      <span className="font-sans text-[var(--ink-muted)]">
                        {ticket.category}
                      </span>
                    ) : null}
                    <span className="font-sans font-semibold">
                      ·{' '}
                      {liveStatus ??
                        (isAnyPending ? 'Checking...' : 'Cleared')}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>

          <button
            type="button"
            onClick={onClearMyTickets}
            className="touch-target shrink-0 rounded px-2 text-xs font-medium text-[var(--ink-muted)] underline hover:text-[var(--ink-primary)]"
          >
            Clear ticket list
          </button>
        </div>
      ) : null}

      {hasAnyError && firstError && !isDismissed ? (
        <ErrorBanner
          message={getApiErrorMessage(firstError)}
          onRetry={handleRetryAll}
          isRetrying={isRetrying}
          onDismiss={() => setDismissedAtSuccess(latestSuccessAt)}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        <TrackerColumn
          title="In Progress on Machines"
          emptyMessage="No print, 3D printing, or CNC jobs are currently running."
          orders={inProgressQuery.data ? activeInProgress : undefined}
          isPending={inProgressQuery.isPending}
          isError={inProgressQuery.isError}
          myTicketIds={myTicketIds}
          headerClass="bg-[var(--status-in-progress-header)] text-[var(--status-in-progress-ink)]"
          countClass="border border-[var(--status-in-progress-border)] bg-[var(--bg-panel)] text-[var(--status-in-progress-ink)]"
          Icon={Cpu}
        />

        <TrackerColumn
          title="Queued Next"
          emptyMessage="Queue is clear. Submit a job above to receive a Ticket ID."
          orders={pendingQuery.data ? activePending : undefined}
          isPending={pendingQuery.isPending}
          isError={pendingQuery.isError}
          showRank
          myTicketIds={myTicketIds}
          headerClass="bg-[var(--status-pending-header)] text-[var(--status-pending-ink)]"
          countClass="border border-[var(--status-pending-border)] bg-[var(--bg-panel)] text-[var(--status-pending-ink)]"
          Icon={Clock}
        />

        <TrackerColumn
          title="Ready for Pickup"
          emptyMessage="Completed jobs ready for pickup at the lab counter will appear here."
          orders={recentCompleted}
          isPending={completedQuery.isPending}
          isError={completedQuery.isError}
          showCompletedAt
          myTicketIds={myTicketIds}
          headerClass="bg-[var(--status-completed-header)] text-[var(--status-completed-ink)]"
          countClass="border border-[var(--status-completed-border)] bg-[var(--bg-panel)] text-[var(--status-completed-ink)]"
          Icon={CheckCircle2}
        />
      </div>
    </section>
  )
}
