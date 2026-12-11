import { CheckCircle2, Clock, Cpu, Maximize2 } from 'lucide-react'
import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { getApiErrorMessage } from '../api/orders'
import { CATEGORY_THEME, extractOrderCategories } from '../data/labPresets'
import { useOrdersByStatus, usePendingQueue } from '../hooks/useOrders'
import type { Order } from '../types/order'
import { formatDuration, formatPhp, formatTimestamp } from '../utils/formatters'
import {
  formatPickupGroupCountLabel,
  groupPickupOrders,
  stripTrailingCategorySuffix,
  type PickupOrderGroup,
} from '../utils/groupPickupOrders'
import { fromApiCategory } from '../utils/pricing'
import type { SubmittedTicketRecord } from '../utils/storage'
import { CategoryBadge } from './CategoryBadge'
import { ErrorBanner } from './ErrorBanner'
import { LaneExpandModal } from './LaneExpandModal'

interface ReadOnlyLiveQueueTrackerProps {
  myTickets: readonly SubmittedTicketRecord[]
  onPruneInactiveTickets: (activeIds: ReadonlySet<number>) => void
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
            {formatDuration(order.estimatedPrepTime * 60)}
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
              {formatDuration(order.waitingSeconds)}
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

const PickupGroupTrackerCard = memo(function PickupGroupTrackerCard({
  group,
  myTicketIds,
}: {
  group: PickupOrderGroup
  myTicketIds: ReadonlySet<number>
}) {
  const isMine = group.orders.some((order) => myTicketIds.has(order.id))
  const countLabel = formatPickupGroupCountLabel(group)

  return (
    <article
      className={`min-w-0 rounded-md border p-3 ${
        isMine
          ? 'border-[var(--accent-primary)] bg-[var(--bg-selected)]'
          : 'border-[var(--border-hairline)] bg-[var(--bg-panel)]'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <h4 className="truncate text-xs font-semibold text-[var(--ink-primary)] sm:text-sm">
              {group.customerName}
            </h4>
            {isMine ? (
              <span className="rounded-full border border-[var(--brand-amber)] bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                Your Order
              </span>
            ) : null}
            {group.batchCode ? (
              <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--ink-muted)]">
                {group.batchCode}
              </span>
            ) : null}
          </div>
          {group.remainingInBatch > 0 ? (
            <p className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900">
              {countLabel}
            </p>
          ) : null}
        </div>

        <div className="shrink-0 text-right">
          <div className="text-[10px] font-medium uppercase tracking-wide text-[var(--ink-muted)]">
            Total Due
          </div>
          <div className="font-mono text-xs font-bold tabular-nums text-[var(--brand-amber)] sm:text-sm">
            {formatPhp(group.totalDuePhp)}
            {group.hasPendingQuote ? ' + TBD' : ''}
          </div>
        </div>
      </div>

      <ul
        role="list"
        className="mt-2.5 m-0 list-none border-t border-[var(--border-hairline)] p-0 pt-1"
      >
        {group.orders.map((order) => {
          const resolvedCategory =
            fromApiCategory(order.category) ??
            extractOrderCategories(order.orderItems)[0] ??
            null
          const cleanTitle = stripTrailingCategorySuffix(
            order.orderItems[0] || order.originalFileName || 'PrintForge Job',
          )
          const isPendingCustomQuote =
            Boolean(order.specsSummary?.startsWith('Custom Request ·')) &&
            (order.price ?? 0) === 0
          return (
            <li
              key={order.id}
              className="flex items-center justify-between gap-2 border-b border-slate-100 py-1.5 last:border-b-0"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-slate-700">
                  #{order.id}
                </span>
                {resolvedCategory ? (
                  <span className="shrink-0">
                    <CategoryBadge category={resolvedCategory} />
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-slate-700">
                    Shop Job
                  </span>
                )}
                <span
                  className="truncate text-xs font-medium text-slate-800"
                  title={cleanTitle}
                >
                  {cleanTitle}
                </span>
              </div>
              <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-slate-700">
                {isPendingCustomQuote ? '₱ TBD' : formatPhp(order.price)}
              </span>
            </li>
          )
        })}
      </ul>
    </article>
  )
})

function PickupTrackerColumn({
  title,
  emptyMessage,
  groups,
  readyTicketCount,
  isPending,
  isError,
  myTicketIds,
  headerClass,
  countClass,
}: {
  title: string
  emptyMessage: string
  groups: PickupOrderGroup[]
  readyTicketCount: number
  isPending: boolean
  isError: boolean
  myTicketIds: ReadonlySet<number>
  headerClass: string
  countClass: string
}) {
  const [isExpanded, setIsExpanded] = useState(false)

  function renderGroupList(inModal: boolean) {
    return (
      <ol
        role="list"
        className={
          inModal
            ? 'm-0 list-none space-y-3 p-0'
            : 'm-0 max-h-[420px] min-h-0 list-none space-y-3 overflow-y-auto p-0 pr-1'
        }
      >
        {groups.map((group) => (
          <li key={inModal ? `expanded-${group.key}` : group.key}>
            <PickupGroupTrackerCard group={group} myTicketIds={myTicketIds} />
          </li>
        ))}
      </ol>
    )
  }

  return (
    <div className="flex min-h-[340px] min-w-0 flex-col overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)]">
      <div
        className={`flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-3.5 py-2.5 ${headerClass}`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <h3 className="truncate text-sm font-semibold tracking-tight">
            {title}
          </h3>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {readyTicketCount > 2 || groups.length > 2 ? (
            <button
              type="button"
              onClick={() => setIsExpanded(true)}
              aria-label={`Expand ${title}`}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors hover:bg-[var(--bg-selected)] ${countClass}`}
            >
              <Maximize2 className="size-3 shrink-0" aria-hidden="true" />
              <span>Expand</span>
            </button>
          ) : null}
          <span
            className={`shrink-0 rounded px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${countClass}`}
          >
            {readyTicketCount}
          </span>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col bg-[var(--bg-well)] p-3.5">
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
        ) : groups.length > 0 ? (
          renderGroupList(false)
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

      {isExpanded && groups.length > 0 ? (
        <LaneExpandModal
          title={title}
          count={readyTicketCount}
          onClose={() => setIsExpanded(false)}
        >
          {renderGroupList(true)}
        </LaneExpandModal>
      ) : null}
    </div>
  )
}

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
  const [isExpanded, setIsExpanded] = useState(false)
  const orderCount = orders?.length ?? 0

  function renderTicketList(list: Order[], inModal: boolean) {
    return (
      <ol
        role="list"
        className={
          inModal
            ? 'm-0 list-none space-y-3 p-0'
            : 'm-0 max-h-[420px] min-h-0 list-none space-y-3 overflow-y-auto p-0 pr-1'
        }
      >
        {list.map((order, index) => (
          <li key={inModal ? `expanded-${order.id}` : order.id}>
            <TrackerTicketCard
              order={order}
              rank={showRank ? index + 1 : undefined}
              isMine={myTicketIds.has(order.id)}
              showCompletedAt={showCompletedAt}
            />
          </li>
        ))}
      </ol>
    )
  }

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
        <div className="flex shrink-0 items-center gap-1.5">
          {orderCount > 2 ? (
            <button
              type="button"
              onClick={() => setIsExpanded(true)}
              aria-label={`Expand ${title}`}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors hover:bg-[var(--bg-selected)] ${countClass}`}
            >
              <Maximize2 className="size-3 shrink-0" aria-hidden="true" />
              <span>Expand</span>
            </button>
          ) : null}
          <span
            className={`shrink-0 rounded px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${countClass}`}
          >
            {orderCount}
          </span>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col bg-[var(--bg-well)] p-3.5">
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
          renderTicketList(orders, false)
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

      {isExpanded && orders && orders.length > 0 ? (
        <LaneExpandModal
          title={title}
          count={orders.length}
          onClose={() => setIsExpanded(false)}
        >
          {renderTicketList(orders, true)}
        </LaneExpandModal>
      ) : null}
    </div>
  )
}

export function ReadOnlyLiveQueueTracker({
  myTickets,
  onPruneInactiveTickets,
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
  }, [completedQuery.data])

  const pickupGroups = useMemo(
    () =>
      groupPickupOrders(recentCompleted, [
        ...activePending,
        ...activeInProgress,
      ]),
    [activeInProgress, activePending, recentCompleted],
  )

  const myTicketIds = useMemo(
    () => new Set(myTickets.map((t) => t.id)),
    [myTickets],
  )

  const activeTicketIds = useMemo(() => {
    const ids = new Set<number>()
    activePending.forEach((o) => ids.add(o.id))
    activeInProgress.forEach((o) => ids.add(o.id))
    completedQuery.data
      ?.filter((o) => o.status === 'COMPLETED')
      .forEach((o) => ids.add(o.id))
    return ids
  }, [activeInProgress, activePending, completedQuery.data])

  const allQueriesReady =
    pendingQuery.isSuccess &&
    inProgressQuery.isSuccess &&
    completedQuery.isSuccess &&
    !pendingQuery.isFetching &&
    !inProgressQuery.isFetching &&
    !completedQuery.isFetching

  useEffect(() => {
    if (!allQueriesReady || myTickets.length === 0) {
      return
    }
    const hasInactive = myTickets.some(
      (ticket) => !activeTicketIds.has(ticket.id),
    )
    if (hasInactive) {
      onPruneInactiveTickets(activeTicketIds)
    }
  }, [activeTicketIds, allQueriesReady, myTickets, onPruneInactiveTickets])

  const firstError =
    pendingQuery.error ?? inProgressQuery.error ?? completedQuery.error ?? null
  const hasAnyError =
    pendingQuery.isError || inProgressQuery.isError || completedQuery.isError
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

        <PickupTrackerColumn
          title="Ready for Pickup"
          emptyMessage="Completed jobs ready for pickup at the lab counter will appear here."
          groups={pickupGroups}
          readyTicketCount={recentCompleted.length}
          isPending={completedQuery.isPending}
          isError={completedQuery.isError}
          myTicketIds={myTicketIds}
          headerClass="bg-[var(--status-completed-header)] text-[var(--status-completed-ink)]"
          countClass="border border-[var(--status-completed-border)] bg-[var(--bg-panel)] text-[var(--status-completed-ink)]"
        />
      </div>
    </section>
  )
}
