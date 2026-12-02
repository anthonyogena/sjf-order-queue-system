import { Check, Loader2, Play, X } from 'lucide-react'
import { memo } from 'react'
import type { Order } from '../types/order'
import {
  formatDuration,
  formatPriorityScore,
  formatTimestamp,
} from '../utils/formatters'

export type OrderTicketPendingAction = 'start' | 'cancel' | 'complete'

export interface OrderTicketProps {
  order: Order
  isTopPriority?: boolean
  pendingAction?: OrderTicketPendingAction | null
  onStart?: (orderId: number) => void
  onCancel?: (orderId: number) => void
  onComplete?: (orderId: number) => void
}

export const OrderTicket = memo(function OrderTicket({
  order,
  isTopPriority = false,
  pendingAction = null,
  onStart,
  onCancel,
  onComplete,
}: OrderTicketProps) {
  const isBusy = pendingAction !== null

  return (
    <article
      className={`rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3 ${
        isTopPriority
          ? 'border-l-[3px] border-l-[var(--accent-primary)]'
          : ''
      }`}
    >
      <div className="flex items-center gap-1.5">
        <span className="font-mono text-xs font-semibold tabular-nums text-[var(--ink-muted)]">
          #{order.id}
        </span>
        {isTopPriority ? (
          <span className="rounded-sm bg-[var(--accent-primary)] px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white uppercase">
            NEXT
          </span>
        ) : null}
      </div>

      <h3 className="mt-1 truncate text-sm font-semibold text-[var(--ink-primary)]">
        {order.customerName}
      </h3>
      <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-muted)] break-words">
        {order.items}
      </p>

      {order.status === 'IN_PROGRESS' ? (
        <dl className="mt-2.5 grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] pt-2 text-xs">
          <div>
            <dt className="text-[11px] text-[var(--ink-muted)]">Prep</dt>
            <dd className="font-mono font-medium tabular-nums text-[var(--ink-primary)]">
              {order.estimatedPrepTimeMinutes}m
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-[var(--ink-muted)]">Started</dt>
            <dd className="font-mono font-medium tabular-nums text-[var(--ink-primary)]">
              {formatTimestamp(order.startedAt)}
            </dd>
          </div>
        </dl>
      ) : (
        <dl className="mt-2.5 grid grid-cols-3 gap-2 border-t border-[var(--border-hairline)] pt-2 text-xs">
          <div>
            <dt className="text-[11px] text-[var(--ink-muted)]">Prep</dt>
            <dd className="font-mono font-medium tabular-nums text-[var(--ink-primary)]">
              {order.estimatedPrepTimeMinutes}m
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-[var(--ink-muted)]">Wait</dt>
            <dd className="font-mono font-medium tabular-nums text-[var(--ink-primary)]">
              {formatDuration(order.waitSeconds)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-[var(--ink-muted)]">Score</dt>
            <dd className="font-mono font-medium tabular-nums text-[var(--ink-primary)]">
              {formatPriorityScore(order.priorityScore)}
            </dd>
          </div>
        </dl>
      )}

      {onStart || onCancel || onComplete ? (
        <div className="mt-2.5 flex items-center gap-2 border-t border-[var(--border-hairline)] pt-2.5">
          {onStart ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onStart(order.id)}
              aria-label={`Start order #${order.id}`}
              className="inline-flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded bg-[var(--accent-primary)] px-2.5 py-1 text-xs font-medium text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendingAction === 'start' ? (
                <>
                  <Loader2
                    className="size-3.5 motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                  <span>Starting...</span>
                </>
              ) : (
                <>
                  <Play className="size-3.5" aria-hidden="true" />
                  <span>Start</span>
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
              className="inline-flex min-h-8 items-center justify-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-medium text-[var(--status-cancel-ink)] transition-colors hover:border-[var(--status-cancel-border)] hover:bg-[var(--status-cancel-bg)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendingAction === 'cancel' ? (
                <>
                  <Loader2
                    className="size-3.5 motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                  <span>Cancelling...</span>
                </>
              ) : (
                <>
                  <X className="size-3.5" aria-hidden="true" />
                  <span>Cancel</span>
                </>
              )}
            </button>
          ) : null}
          {onComplete ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onComplete(order.id)}
              aria-label={`Complete order #${order.id}`}
              className="inline-flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded bg-[var(--status-completed-ink)] px-2.5 py-1 text-xs font-medium text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pendingAction === 'complete' ? (
                <>
                  <Loader2
                    className="size-3.5 motion-safe:animate-spin"
                    aria-hidden="true"
                  />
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
        </div>
      ) : null}
    </article>
  )
})
