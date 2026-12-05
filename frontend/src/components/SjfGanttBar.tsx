import { ArrowRight, Cpu } from 'lucide-react'
import { CATEGORY_THEME, extractOrderCategories } from '../data/labPresets'
import { useOrdersByStatus, usePendingQueue } from '../hooks/useOrders'
import { fromApiCategory } from '../utils/pricing'

export function SjfGanttBar() {
  const inProgressQuery = useOrdersByStatus('IN_PROGRESS')
  const pendingQuery = usePendingQueue()

  const activeOrders = inProgressQuery.data ?? []
  const queuedOrders = pendingQuery.data ?? []

  return (
    <div
      aria-label="Live SJF execution order"
      className="mt-2.5 flex flex-col gap-1.5 border-t border-[var(--border-hairline)] pt-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
          <Cpu className="size-3.5 text-[var(--brand-amber)]" aria-hidden="true" />
          <span>Live SJF Execution Strip (Non-Preemptive)</span>
        </span>
        <span className="font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
          {activeOrders.length} active · {queuedOrders.length} queued
        </span>
      </div>

      {activeOrders.length === 0 && queuedOrders.length === 0 ? (
        <p className="rounded border border-dashed border-[var(--border-hairline)] bg-[var(--bg-well)] px-3 py-1.5 text-xs text-[var(--ink-muted)]">
          Execution strip idle — no active or queued machine runs.
        </p>
      ) : (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {activeOrders.map((order) => {
            const category =
              fromApiCategory(order.category) ??
              extractOrderCategories(order.orderItems)[0] ??
              null
            const accent = category ? CATEGORY_THEME[category].leftAccentClass : ''
            return (
              <div
                key={`gantt-active-${order.id}`}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded border border-[var(--status-in-progress-border)] bg-[var(--status-in-progress-bg)] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[var(--status-in-progress-ink)] ${accent}`}
              >
                <span>Active #{order.id}</span>
                <span className="opacity-75">({order.estimatedPrepTime}m)</span>
              </div>
            )
          })}

          {activeOrders.length > 0 && queuedOrders.length > 0 ? (
            <ArrowRight
              className="size-3.5 shrink-0 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
          ) : null}

          {queuedOrders.map((order, idx) => {
            const isNext = idx === 0
            const category =
              fromApiCategory(order.category) ??
              extractOrderCategories(order.orderItems)[0] ??
              null
            const accent =
              !isNext && category ? CATEGORY_THEME[category].leftAccentClass : ''
            return (
              <div key={`gantt-pending-${order.id}`} className="inline-flex shrink-0 items-center gap-1.5">
                {idx > 0 ? (
                  <ArrowRight
                    className="size-3 shrink-0 text-[var(--ink-muted)]"
                    aria-hidden="true"
                  />
                ) : null}
                <div
                  className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-xs tabular-nums ${
                    isNext
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-bold text-white'
                      : `border-[var(--border-hairline)] bg-[var(--bg-well)] font-medium text-[var(--ink-primary)] ${accent}`
                  }`}
                >
                  <span className={isNext ? 'text-[var(--mark-gold)]' : 'text-[var(--ink-muted)]'}>
                    {isNext ? '#1 NEXT' : `#${idx + 1}`}
                  </span>
                  <span>#{order.id}</span>
                  <span className={isNext ? 'text-slate-200' : 'text-[var(--ink-muted)]'}>
                    ({order.estimatedPrepTime}m)
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
