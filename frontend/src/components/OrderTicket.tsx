import { Ban, Check, Download, Loader2, Paperclip, Play } from 'lucide-react'
import { memo } from 'react'
import { CATEGORY_THEME, extractOrderCategories } from '../data/labPresets'
import type { Order } from '../types/order'
import { formatMmSs, formatPhp, formatTimestamp } from '../utils/formatters'
import { fromApiCategory } from '../utils/pricing'
import { CategoryBadge } from './CategoryBadge'

export type OrderTicketPendingAction = 'start' | 'complete' | 'cancel'

export interface OrderTicketProps {
  order: Order
  queueRank?: number
  pendingAction?: OrderTicketPendingAction | null
  isDownloading?: boolean
  confirmingOutOfOrder?: boolean
  isConfirmingCancel?: boolean
  onDownloadFile?: (order: Order) => void
  onStart?: (orderId: number) => void
  onConfirmOutOfOrder?: (orderId: number) => void
  onCancelOutOfOrder?: () => void
  onCancel?: (orderId: number) => void
  onConfirmCancel?: (orderId: number) => void
  onDismissCancel?: () => void
  onComplete?: (orderId: number) => void
}

export const OrderTicket = memo(function OrderTicket({
  order,
  queueRank,
  pendingAction = null,
  isDownloading = false,
  confirmingOutOfOrder = false,
  isConfirmingCancel = false,
  onDownloadFile,
  onStart,
  onConfirmOutOfOrder,
  onCancelOutOfOrder,
  onCancel,
  onConfirmCancel,
  onDismissCancel,
  onComplete,
}: OrderTicketProps) {
  const isBusy = pendingAction !== null
  const isNextInQueue = queueRank === 1
  const mappedCategory = fromApiCategory(order.category)
  const categories = mappedCategory
    ? [mappedCategory]
    : extractOrderCategories(order.orderItems)
  const burstTime = formatMmSs(order.estimatedPrepTime * 60)
  const singleCategory = categories.length === 1 ? categories[0] : null
  const leftAccent =
    !isNextInQueue && singleCategory
      ? CATEGORY_THEME[singleCategory].leftAccentClass
      : ''

  return (
    <article
      className={`min-w-0 rounded-md border p-3 ${
        isNextInQueue
          ? 'border-[var(--accent-primary)] bg-[var(--bg-selected)]'
          : `border-[var(--border-hairline)] bg-[var(--bg-panel)] ${leftAccent}`
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <h3 className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[var(--ink-primary)]">
            Ticket #{order.id}
          </h3>
          {queueRank !== undefined ? (
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                isNextInQueue
                  ? 'bg-[var(--accent-primary)] text-[var(--mark-gold)]'
                  : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
              }`}
            >
              {isNextInQueue ? '#1 NEXT' : `#${queueRank}`}
            </span>
          ) : null}
          {order.batchCode ? (
            <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--ink-muted)]">
              {order.batchCode}
            </span>
          ) : null}
        </div>
        <span className="min-w-0 max-w-full truncate text-xs font-medium text-[var(--ink-muted)]">
          {order.customerName}
        </span>
      </div>

      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap gap-1">
          {categories.map((cat) => (
            <CategoryBadge key={cat} category={cat} />
          ))}
        </div>
        {typeof order.price === 'number' ? (
          <span className="font-mono text-xs font-bold tabular-nums text-[var(--brand-amber)]">
            {formatPhp(order.price)}
          </span>
        ) : null}
      </div>

      <ul
        role="list"
        className="mt-1.5 m-0 list-none space-y-0.5 p-0 text-xs font-medium leading-relaxed text-[var(--ink-primary)]"
      >
        {order.orderItems.map((item, idx) => (
          <li key={`${order.id}-item-${idx}`} className="wrap-anywhere">
            {item}
          </li>
        ))}
      </ul>

      {order.specsSummary ? (
        <p className="mt-0.5 text-[11px] leading-snug text-[var(--ink-muted)] wrap-anywhere">
          {order.specsSummary}
        </p>
      ) : null}

      {order.hasFile && order.originalFileName ? (
        <div className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
          <Paperclip className="size-3 shrink-0 text-[var(--brand-amber)]" aria-hidden="true" />
          <span className="truncate">{order.originalFileName}</span>
        </div>
      ) : null}

      <dl className="mt-2.5 grid grid-cols-3 gap-x-2 gap-y-1.5 border-t border-[var(--border-hairline)] pt-2 text-xs">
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
            {burstTime}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[10px] font-medium text-[var(--ink-muted)]">
            Wait (WT)
          </dt>
          <dd className="font-mono text-[11px] font-medium tabular-nums text-[var(--ink-primary)]">
            {formatMmSs(order.waitingSeconds)}
          </dd>
        </div>
        {order.status === 'IN_PROGRESS' ? (
          <div className="col-span-3 flex items-baseline justify-between gap-2 border-t border-[var(--border-hairline)] pt-1.5">
            <dt className="text-[11px] text-[var(--ink-muted)]">Started</dt>
            <dd className="font-mono text-[11px] font-medium tabular-nums text-[var(--ink-primary)]">
              {formatTimestamp(order.startedAt)}
            </dd>
          </div>
        ) : null}
      </dl>

      {order.hasFile && onDownloadFile ? (
        <div className="mt-2">
          <button
            type="button"
            disabled={isDownloading}
            onClick={() => onDownloadFile(order)}
            aria-label={`Download File for ticket #${order.id}`}
            className="touch-target inline-flex w-full items-center justify-center gap-1.5 rounded border border-[var(--border-control)] bg-[var(--bg-well)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-selected)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDownloading ? (
              <>
                <span
                  className="inline-flex motion-safe:animate-spin"
                  aria-hidden="true"
                >
                  <Loader2 className="size-3.5" />
                </span>
                <span>Downloading...</span>
              </>
            ) : (
              <>
                <Download className="size-3.5 text-[var(--brand-amber)]" aria-hidden="true" />
                <span>Download File</span>
              </>
            )}
          </button>
        </div>
      ) : null}

      {isConfirmingCancel ? (
        <div
          role="group"
          aria-label={`Confirm cancellation of order #${order.id}`}
          className="mt-2.5 rounded border border-[var(--status-cancel-border)] bg-[var(--status-cancel-bg)] p-2.5 text-xs text-[var(--status-cancel-ink)]"
        >
          <p className="font-medium leading-snug">Cancel this order?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onConfirmCancel?.(order.id)}
              className="touch-target inline-flex flex-1 items-center justify-center rounded bg-[var(--status-cancel-ink)] px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-[var(--status-cancel-ink)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendingAction === 'cancel' ? (
                <>
                  <span
                    className="inline-flex motion-safe:animate-spin"
                    aria-hidden="true"
                  >
                    <Loader2 className="size-3.5" />
                  </span>
                  <span>Cancelling...</span>
                </>
              ) : (
                <span>Yes, cancel</span>
              )}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={onDismissCancel}
              className="touch-target inline-flex flex-1 items-center justify-center rounded border border-[var(--border-control)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Keep order
            </button>
          </div>
        </div>
      ) : confirmingOutOfOrder && onConfirmOutOfOrder && onCancelOutOfOrder ? (
        <div
          role="alert"
          className="mt-2.5 rounded border border-[var(--status-pending-border)] bg-[var(--status-pending-bg)] p-2.5 text-xs text-[var(--status-pending-ink)]"
        >
          <p className="font-medium leading-snug">
            A shorter job (#1 NEXT) is ahead in queue. Start Ticket #{order.id}{' '}
            out of order?
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onConfirmOutOfOrder(order.id)}
              className="touch-target inline-flex flex-1 items-center justify-center rounded bg-[var(--accent-primary)] px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
            >
              Confirm Start
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={onCancelOutOfOrder}
              className="touch-target inline-flex flex-1 items-center justify-center rounded border border-[var(--border-control)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Keep in Queue
            </button>
          </div>
        </div>
      ) : onStart || onComplete || onCancel ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-2.5">
          {onStart ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onStart(order.id)}
              aria-label={
                isNextInQueue
                  ? `Start Next Job #${order.id}`
                  : `Start Job #${order.id}`
              }
              className={`touch-target inline-flex flex-1 basis-28 items-center justify-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                isNextInQueue
                  ? 'bg-[var(--accent-primary)] font-semibold text-white hover:bg-[var(--accent-primary-hover)]'
                  : 'border border-[var(--border-control)] bg-[var(--bg-panel)] text-[var(--ink-primary)] hover:border-[var(--border-control-hover)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              {pendingAction === 'start' ? (
                <>
                  <span
                    className="inline-flex motion-safe:animate-spin"
                    aria-hidden="true"
                  >
                    <Loader2 className="size-3.5" />
                  </span>
                  <span>Starting...</span>
                </>
              ) : (
                <>
                  <Play className="size-3.5" aria-hidden="true" />
                  <span>{isNextInQueue ? 'Start Next Job' : 'Start Job'}</span>
                </>
              )}
            </button>
          ) : null}

          {onComplete ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onComplete(order.id)}
              aria-label={`Complete job #${order.id}`}
              className="touch-target inline-flex flex-1 basis-28 items-center justify-center gap-1.5 rounded border border-[var(--status-completed-ink)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-semibold text-[var(--status-completed-ink)] transition-colors hover:bg-[var(--status-completed-bg)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendingAction === 'complete' ? (
                <>
                  <span
                    className="inline-flex motion-safe:animate-spin"
                    aria-hidden="true"
                  >
                    <Loader2 className="size-3.5" />
                  </span>
                  <span>Completing...</span>
                </>
              ) : (
                <>
                  <Check className="size-3.5" aria-hidden="true" />
                  <span>Complete</span>
                </>
              )}
            </button>
          ) : null}

          {onCancel ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onCancel(order.id)}
              aria-label={`Cancel order #${order.id}`}
              className="touch-target inline-flex flex-1 basis-24 items-center justify-center gap-1.5 rounded border border-[var(--status-cancel-border)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--status-cancel-ink)] transition-colors hover:bg-[var(--status-cancel-bg)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Ban className="size-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  )
})
