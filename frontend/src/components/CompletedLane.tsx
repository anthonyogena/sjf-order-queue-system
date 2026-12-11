import { useQuery } from '@tanstack/react-query'
import { Ban, CheckCircle2, Loader2 } from 'lucide-react'
import { memo, useCallback, useMemo, useRef, useState } from 'react'
import { getApiErrorMessage, listOrders } from '../api/orders'
import { CATEGORY_THEME, extractOrderCategories } from '../data/labPresets'
import {
  orderKeys,
  useFailedPickupOrder,
  useOrdersByStatus,
  usePendingQueue,
  usePickupOrder,
} from '../hooks/useOrders'
import type { Order } from '../types/order'
import {
  computeTurnaroundSeconds,
  formatDuration,
  formatTimestamp,
} from '../utils/formatters'
import {
  formatPickupGroupCountLabel,
  formatPickupGroupTotalDue,
  groupPickupOrders,
  isUnquotedOrder,
  stripTrailingCategorySuffix,
  type PickupOrderGroup,
} from '../utils/groupPickupOrders'
import { fromApiCategory } from '../utils/pricing'
import { CategoryBadge } from './CategoryBadge'
import { ErrorBanner } from './ErrorBanner'
import { LaneExpandModal } from './LaneExpandModal'
import { QuotePriceControl } from './QuoteEditor'

const DEFAULT_COMPLETED_LIMIT = 20

const COMPLETED_SKELETON = (
  <div role="status" aria-busy="true" className="space-y-2.5">
    <span className="visually-hidden">Loading ready for pickup jobs</span>
    {[0, 1, 2].map((item) => (
      <div
        key={item}
        className="motion-safe:animate-pulse rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="h-3.5 w-24 rounded bg-[var(--bg-track)]" />
          <div className="h-3.5 w-16 rounded bg-[var(--bg-track)]" />
        </div>
        <div className="mt-2 h-3 w-4/5 rounded bg-[var(--bg-track)]" />
        <div className="mt-2.5 h-3 w-28 rounded bg-[var(--bg-track)]" />
      </div>
    ))}
  </div>
)

const CompletedOrderItemRow = memo(function CompletedOrderItemRow({
  order,
  isMultiItem,
  isPickingUp,
  isFailingPickup,
  isConfirmingFailedPickup,
  onConfirmPickup,
  onRequestFailedPickup,
  onConfirmFailedPickup,
  onDismissFailedPickup,
}: {
  order: Order
  isMultiItem: boolean
  isPickingUp: boolean
  isFailingPickup: boolean
  isConfirmingFailedPickup: boolean
  onConfirmPickup: (orderId: number) => void
  onRequestFailedPickup: (orderId: number) => void
  onConfirmFailedPickup: (orderId: number) => void
  onDismissFailedPickup: () => void
}) {
  const mappedCategory = fromApiCategory(order.category)
  const categories = mappedCategory
    ? [mappedCategory]
    : extractOrderCategories(order.orderItems)
  const singleCategory = categories.length === 1 ? categories[0] : null
  const primaryCategory = categories[0] ?? null
  const leftAccent = singleCategory
    ? CATEGORY_THEME[singleCategory].leftAccentClass
    : ''
  const turnaroundSeconds = computeTurnaroundSeconds(
    order.createdAt,
    order.completedAt,
  )
  const cleanTitle = stripTrailingCategorySuffix(
    order.orderItems[0] || order.originalFileName || 'PrintForge Job',
  )
  const remainingItems = order.orderItems.slice(1)

  return (
    <li className={`min-w-0 p-2.5 ${leftAccent}`}>
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-slate-700">
            #{order.id}
          </span>
          {primaryCategory ? (
            <span className="shrink-0">
              <CategoryBadge category={primaryCategory} />
            </span>
          ) : null}
          <span
            className="truncate text-xs font-medium text-slate-800"
            title={cleanTitle}
          >
            {cleanTitle}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {isUnquotedOrder(order) ? (
            <span className="font-mono text-xs font-semibold text-amber-700">
              TBD
            </span>
          ) : null}
          <QuotePriceControl
            order={order}
            className="font-mono text-xs font-semibold text-slate-700"
          />
        </div>
      </div>

      {remainingItems.length > 0 ? (
        <ul
          role="list"
          className="mt-1 m-0 list-none space-y-0.5 p-0 text-xs font-medium leading-relaxed text-slate-700"
        >
          {remainingItems.map((item, idx) => (
            <li key={`${order.id}-item-${idx + 1}`} className="wrap-anywhere">
              {stripTrailingCategorySuffix(item)}
            </li>
          ))}
        </ul>
      ) : null}

      {order.specsSummary ? (
        <p className="mt-1.5 text-[11px] leading-snug text-[var(--ink-muted)] wrap-anywhere">
          {order.specsSummary}
        </p>
      ) : null}

      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-[var(--border-hairline)] pt-2 text-xs">
        <div className="min-w-0">
          <dt className="text-[10px] font-medium text-[var(--ink-muted)]">
            Submitted (AT)
          </dt>
          <dd className="font-mono text-[11px] font-medium tabular-nums text-[var(--ink-primary)]">
            {formatTimestamp(order.createdAt)}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[10px] font-medium text-[var(--ink-muted)]">
            Est. Time (BT)
          </dt>
          <dd className="font-mono text-[11px] font-semibold tabular-nums text-[var(--ink-primary)]">
            {formatDuration(order.estimatedPrepTime * 60)}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[10px] font-medium text-[var(--ink-muted)]">
            Wait (WT)
          </dt>
          <dd className="font-mono text-[11px] font-medium tabular-nums text-[var(--ink-primary)]">
            {formatDuration(order.waitingSeconds)}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[10px] font-medium text-[var(--ink-muted)]">
            Total Time (TAT)
          </dt>
          <dd className="font-mono text-[11px] font-semibold tabular-nums text-[var(--status-completed-ink)]">
            {turnaroundSeconds !== null
              ? formatDuration(turnaroundSeconds)
              : '—'}
          </dd>
        </div>
      </dl>

      <div className="mt-2 border-t border-[var(--border-hairline)] pt-2">
        {isConfirmingFailedPickup ? (
          <div
            role="alert"
            className="rounded border border-[var(--status-cancel-border)] bg-[var(--status-cancel-bg)] p-2.5 text-xs text-[var(--status-cancel-ink)]"
          >
            <p className="font-medium leading-snug">
              Mark ticket #{order.id} as uncollected? It moves to the archive
              and will not count toward collected revenue.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isFailingPickup}
                onClick={() => onConfirmFailedPickup(order.id)}
                className="touch-target inline-flex flex-1 items-center justify-center gap-1.5 rounded bg-[var(--status-cancel-ink)] px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isFailingPickup ? (
                  <>
                    <span
                      className="inline-flex motion-safe:animate-spin"
                      aria-hidden="true"
                    >
                      <Loader2 className="size-3.5" />
                    </span>
                    <span>Archiving...</span>
                  </>
                ) : (
                  <span>Confirm Failed Pickup</span>
                )}
              </button>
              <button
                type="button"
                disabled={isFailingPickup}
                onClick={onDismissFailedPickup}
                className="touch-target inline-flex flex-1 items-center justify-center rounded border border-[var(--border-control)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Keep in Pickup
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isPickingUp || isFailingPickup}
              onClick={() => onConfirmPickup(order.id)}
              aria-label={`Confirm Picked Up for ticket #${order.id}`}
              className={
                isMultiItem
                  ? 'touch-target inline-flex flex-1 basis-28 items-center justify-center gap-1.5 rounded border border-[var(--status-completed-border)] bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-semibold text-[var(--status-completed-ink)] transition-colors hover:bg-[var(--status-completed-header)] disabled:cursor-not-allowed disabled:opacity-60'
                  : 'touch-target inline-flex flex-1 basis-32 items-center justify-center gap-1.5 rounded bg-[var(--status-completed-ink)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60'
              }
            >
              {isPickingUp ? (
                <>
                  <span
                    className="inline-flex motion-safe:animate-spin"
                    aria-hidden="true"
                  >
                    <Loader2 className="size-3.5" />
                  </span>
                  <span>Confirming...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  <span>
                    {isMultiItem ? 'Picked Up' : 'Confirm Picked Up'}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isPickingUp || isFailingPickup}
              onClick={() => onRequestFailedPickup(order.id)}
              aria-label={`Failed Pickup for ticket #${order.id}`}
              className={
                isMultiItem
                  ? 'touch-target inline-flex flex-1 basis-28 items-center justify-center gap-1.5 rounded border border-[var(--status-cancel-border)] bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-semibold text-[var(--status-cancel-ink)] transition-colors hover:bg-[var(--status-cancel-bg)] disabled:cursor-not-allowed disabled:opacity-60'
                  : 'touch-target inline-flex flex-1 basis-32 items-center justify-center gap-1.5 rounded border border-[var(--status-cancel-border)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-semibold text-[var(--status-cancel-ink)] transition-colors hover:bg-[var(--status-cancel-bg)] disabled:cursor-not-allowed disabled:opacity-60'
              }
            >
              {isFailingPickup ? (
                <>
                  <span
                    className="inline-flex motion-safe:animate-spin"
                    aria-hidden="true"
                  >
                    <Loader2 className="size-3.5" />
                  </span>
                  <span>Archiving...</span>
                </>
              ) : (
                <>
                  <Ban className="size-3.5" aria-hidden="true" />
                  <span>Failed Pickup</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </li>
  )
})

const PickupGroupCard = memo(function PickupGroupCard({
  group,
  pendingActions,
  pickingUpGroupKey,
  confirmingFailedPickupId,
  onConfirmPickup,
  onConfirmAllPickedUp,
  onRequestFailedPickup,
  onConfirmFailedPickup,
  onDismissFailedPickup,
}: {
  group: PickupOrderGroup
  pendingActions: Record<number, 'pickup' | 'failedPickup'>
  pickingUpGroupKey: string | null
  confirmingFailedPickupId: number | null
  onConfirmPickup: (orderId: number) => void
  onConfirmAllPickedUp: (group: PickupOrderGroup) => void
  onRequestFailedPickup: (orderId: number) => void
  onConfirmFailedPickup: (orderId: number) => void
  onDismissFailedPickup: () => void
}) {
  const isMultiItem = group.orders.length >= 2
  const isGroupBusy =
    pickingUpGroupKey === group.key ||
    group.orders.some((order) => Boolean(pendingActions[order.id]))
  const countLabel = formatPickupGroupCountLabel(group)

  return (
    <article className="min-w-0 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate text-sm font-semibold text-[var(--ink-primary)]">
              {group.customerName}
            </h3>
            {group.batchCode ? (
              <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--ink-muted)]">
                {group.batchCode}
              </span>
            ) : null}
          </div>
          <div>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                group.remainingInBatch > 0
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              {countLabel}
            </span>
          </div>
        </div>

        <div className="shrink-0 text-right">
          <div className="text-[10px] font-medium uppercase tracking-wide text-[var(--ink-muted)]">
            Total Due
          </div>
          <div className="font-mono text-sm font-bold tabular-nums text-[var(--brand-amber)]">
            {formatPickupGroupTotalDue(group)}
          </div>
        </div>
      </div>

      <ul
        role="list"
        className="mt-2.5 m-0 list-none divide-y divide-slate-100 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 p-0"
      >
        {group.orders.map((order) => (
          <CompletedOrderItemRow
            key={order.id}
            order={order}
            isMultiItem={isMultiItem}
            isPickingUp={pendingActions[order.id] === 'pickup'}
            isFailingPickup={pendingActions[order.id] === 'failedPickup'}
            isConfirmingFailedPickup={confirmingFailedPickupId === order.id}
            onConfirmPickup={onConfirmPickup}
            onRequestFailedPickup={onRequestFailedPickup}
            onConfirmFailedPickup={onConfirmFailedPickup}
            onDismissFailedPickup={onDismissFailedPickup}
          />
        ))}
      </ul>

      {isMultiItem ? (
        <div className="mt-2.5">
          <button
            type="button"
            disabled={isGroupBusy}
            onClick={() => onConfirmAllPickedUp(group)}
            className="touch-target inline-flex w-full items-center justify-center gap-1.5 rounded bg-[var(--status-completed-ink)] px-3 py-2 text-xs font-semibold text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pickingUpGroupKey === group.key ? (
              <>
                <span
                  className="inline-flex motion-safe:animate-spin"
                  aria-hidden="true"
                >
                  <Loader2 className="size-3.5" />
                </span>
                <span>Confirming {group.orders.length} Items...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                <span>Confirm All Picked Up ({group.orders.length})</span>
              </>
            )}
          </button>
        </div>
      ) : null}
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

interface CompletedLaneProps {
  isExpanded?: boolean
  onCloseExpand?: () => void
}

export function CompletedLane({
  isExpanded = false,
  onCloseExpand,
}: CompletedLaneProps = {}) {
  const {
    data: orders,
    isPending,
    isError: isQueryError,
  } = useOrdersByStatus('COMPLETED')
  const { data: pendingOrders = [] } = usePendingQueue()
  const { data: inProgressOrders = [] } = useOrdersByStatus('IN_PROGRESS')

  const { mutate: pickupMutate, mutateAsync: pickupMutateAsync } =
    usePickupOrder()
  const { mutate: failedPickupMutate } = useFailedPickupOrder()
  const [pendingActions, setPendingActions] = useState<
    Record<number, 'pickup' | 'failedPickup'>
  >({})
  const [pickingUpGroupKey, setPickingUpGroupKey] = useState<string | null>(
    null,
  )
  const pendingIdsRef = useRef(new Set<number>())
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [confirmingFailedPickupId, setConfirmingFailedPickupId] = useState<
    number | null
  >(null)
  const [showAll, setShowAll] = useState(false)

  const clearPendingAction = useCallback((orderId: number) => {
    pendingIdsRef.current.delete(orderId)
    setPendingActions((prev) => {
      if (!(orderId in prev)) {
        return prev
      }
      const next = { ...prev }
      delete next[orderId]
      return next
    })
  }, [])

  const handleConfirmPickup = useCallback(
    (orderId: number) => {
      if (pendingIdsRef.current.has(orderId)) {
        return
      }
      pendingIdsRef.current.add(orderId)
      setMutationError(null)
      setPendingActions((prev) => ({ ...prev, [orderId]: 'pickup' }))

      pickupMutate(orderId, {
        onError: (err) => {
          setMutationError(getApiErrorMessage(err))
        },
        onSettled: () => {
          clearPendingAction(orderId)
        },
      })
    },
    [clearPendingAction, pickupMutate],
  )

  const handleConfirmAllPickedUp = useCallback(
    async (group: PickupOrderGroup) => {
      const targetIds = group.orders
        .map((order) => order.id)
        .filter((id) => !pendingIdsRef.current.has(id))
      if (targetIds.length === 0) {
        return
      }

      for (const id of targetIds) {
        pendingIdsRef.current.add(id)
      }
      setMutationError(null)
      setConfirmingFailedPickupId((prev) =>
        prev !== null && targetIds.includes(prev) ? null : prev,
      )
      setPickingUpGroupKey(group.key)
      setPendingActions((prev) => {
        const next = { ...prev }
        for (const id of targetIds) {
          next[id] = 'pickup'
        }
        return next
      })

      try {
        const results = await Promise.allSettled(
          targetIds.map((id) => pickupMutateAsync(id)),
        )
        const rejected = results.find(
          (result): result is PromiseRejectedResult =>
            result.status === 'rejected',
        )
        if (rejected) {
          setMutationError(getApiErrorMessage(rejected.reason))
        }
      } finally {
        for (const id of targetIds) {
          pendingIdsRef.current.delete(id)
        }
        setPendingActions((prev) => {
          const next = { ...prev }
          for (const id of targetIds) {
            delete next[id]
          }
          return next
        })
        setPickingUpGroupKey(null)
      }
    },
    [pickupMutateAsync],
  )

  const handleRequestFailedPickup = useCallback((orderId: number) => {
    setMutationError(null)
    setConfirmingFailedPickupId(orderId)
  }, [])

  const handleDismissFailedPickup = useCallback(() => {
    setConfirmingFailedPickupId(null)
  }, [])

  const handleConfirmFailedPickup = useCallback(
    (orderId: number) => {
      if (pendingIdsRef.current.has(orderId)) {
        return
      }
      pendingIdsRef.current.add(orderId)
      setMutationError(null)
      setConfirmingFailedPickupId(null)
      setPendingActions((prev) => ({ ...prev, [orderId]: 'failedPickup' }))

      failedPickupMutate(orderId, {
        onError: (err) => {
          setMutationError(getApiErrorMessage(err))
        },
        onSettled: () => {
          clearPendingAction(orderId)
        },
      })
    },
    [clearPendingAction, failedPickupMutate],
  )

  const completedOnly = useMemo(() => {
    if (!orders || orders.length === 0) {
      return []
    }
    return orders.filter((o) => o.status === 'COMPLETED')
  }, [orders])

  const pickupGroups = useMemo(
    () => groupPickupOrders(completedOnly, [...pendingOrders, ...inProgressOrders]),
    [completedOnly, inProgressOrders, pendingOrders],
  )

  const visibleGroups = showAll
    ? pickupGroups
    : pickupGroups.slice(0, DEFAULT_COMPLETED_LIMIT)

  return (
    <div className="flex flex-1 flex-col gap-3">
      {mutationError ? (
        <ErrorBanner
          message={mutationError}
          onDismiss={() => setMutationError(null)}
        />
      ) : null}

      {isPending ? (
        COMPLETED_SKELETON
      ) : visibleGroups.length > 0 ? (
        <>
          <ol
            role="list"
            className="m-0 max-h-[460px] list-none space-y-3 overflow-y-auto p-0 pr-1"
          >
            {visibleGroups.map((group) => (
              <li key={group.key}>
                <PickupGroupCard
                  group={group}
                  pendingActions={pendingActions}
                  pickingUpGroupKey={pickingUpGroupKey}
                  confirmingFailedPickupId={confirmingFailedPickupId}
                  onConfirmPickup={handleConfirmPickup}
                  onConfirmAllPickedUp={(targetGroup) => {
                    void handleConfirmAllPickedUp(targetGroup)
                  }}
                  onRequestFailedPickup={handleRequestFailedPickup}
                  onConfirmFailedPickup={handleConfirmFailedPickup}
                  onDismissFailedPickup={handleDismissFailedPickup}
                />
              </li>
            ))}
          </ol>

          {pickupGroups.length > DEFAULT_COMPLETED_LIMIT ? (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="touch-target inline-flex w-full items-center justify-center rounded border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-control-hover)] hover:bg-[var(--bg-subtle)]"
            >
              {showAll
                ? `Show recent ${DEFAULT_COMPLETED_LIMIT}`
                : `Show all (${pickupGroups.length})`}
            </button>
          ) : null}
        </>
      ) : !isQueryError ? (
        <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-10 text-center text-xs text-[var(--ink-muted)]">
          Completed print, 3D printing, and CNC jobs ready for counter pickup
          will appear here.
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-10 text-center text-xs text-[var(--ink-muted)]">
          Waiting for connection to restore.
        </div>
      )}

      {isExpanded && onCloseExpand && completedOnly.length > 0 ? (
        <LaneExpandModal
          title="Ready for Pickup"
          count={completedOnly.length}
          onClose={onCloseExpand}
        >
          <ol role="list" className="m-0 list-none space-y-3 p-0">
            {pickupGroups.map((group) => (
              <li key={`expanded-${group.key}`}>
                <PickupGroupCard
                  group={group}
                  pendingActions={pendingActions}
                  pickingUpGroupKey={pickingUpGroupKey}
                  confirmingFailedPickupId={confirmingFailedPickupId}
                  onConfirmPickup={handleConfirmPickup}
                  onConfirmAllPickedUp={(targetGroup) => {
                    void handleConfirmAllPickedUp(targetGroup)
                  }}
                  onRequestFailedPickup={handleRequestFailedPickup}
                  onConfirmFailedPickup={handleConfirmFailedPickup}
                  onDismissFailedPickup={handleDismissFailedPickup}
                />
              </li>
            ))}
          </ol>
        </LaneExpandModal>
      ) : null}
    </div>
  )
}
