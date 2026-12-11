import { Archive, Search, X } from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { extractOrderCategories } from '../data/labPresets'
import { useArchivedOrders } from '../hooks/useOrders'
import {
  computeTurnaroundSeconds,
  formatDuration,
  formatPhp,
  formatTimestamp,
} from '../utils/formatters'
import { fromApiCategory } from '../utils/pricing'
import { CategoryBadge } from './CategoryBadge'

interface PickupArchiveModalProps {
  onClose: () => void
}

type ArchiveFilter = 'ALL' | 'PICKED_UP' | 'FAILED_PICKUP' | 'CANCELLED'

export function PickupArchiveModal({ onClose }: PickupArchiveModalProps) {
  const headingId = useId()
  const searchId = useId()
  const { data: archived = [], isPending } = useArchivedOrders()

  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<ArchiveFilter>('ALL')

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const filteredOrders = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    return archived.filter((order) => {
      if (statusFilter !== 'ALL' && order.status !== statusFilter) {
        return false
      }
      if (!query) {
        return true
      }
      const categoryLabel = fromApiCategory(order.category) ?? ''
      const haystack = [
        `#${order.id}`,
        order.batchCode ?? '',
        order.customerName,
        categoryLabel,
        order.specsSummary ?? '',
        order.originalFileName ?? '',
        order.orderItems.join(' '),
        order.pickedUpBy ?? '',
        order.failedPickupBy ?? '',
        order.completedBy ?? '',
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })
  }, [archived, searchTerm, statusFilter])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="flex max-h-[88dvh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-well)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Archive
              className="size-4 text-[var(--brand-amber)]"
              aria-hidden="true"
            />
            <h2
              id={headingId}
              className="text-base font-bold tracking-tight text-[var(--ink-primary)]"
            >
              Pickup &amp; Cancellation Archive ({archived.length})
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close pickup archive"
            className="touch-target inline-flex size-9 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-panel)] px-5 py-3">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <label htmlFor={searchId} className="visually-hidden">
              Search archive
            </label>
            <input
              id={searchId}
              type="search"
              placeholder="Search ticket, batch, customer, or file..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-9 w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-well)] pr-3 pl-8 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
            />
          </div>

          <div
            role="group"
            aria-label="Filter archive status"
            className="flex items-center gap-1.5"
          >
            {(
              [
                { value: 'ALL', label: 'All' },
                { value: 'PICKED_UP', label: 'Picked Up' },
                { value: 'FAILED_PICKUP', label: 'Failed Pickup' },
                { value: 'CANCELLED', label: 'Cancelled' },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.value
              return (
                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(tab.value)}
                  className={`rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-well)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4">
          {isPending ? (
            <p className="py-8 text-center text-xs text-[var(--ink-muted)]">
              Loading archive records...
            </p>
          ) : filteredOrders.length === 0 ? (
            <div className="rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-well)] px-4 py-12 text-center text-xs text-[var(--ink-muted)]">
              No archived jobs match the current filter.
            </div>
          ) : (
            <div className="max-h-[340px] overflow-auto rounded-lg border border-[var(--border-hairline)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 border-b border-[var(--border-hairline)] bg-slate-50 text-[11px] font-semibold uppercase text-[var(--ink-muted)]">
                  <tr>
                    <th className="px-3 py-2.5">Ticket</th>
                    <th className="px-3 py-2.5">Batch</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Customer</th>
                    <th className="px-3 py-2.5">Category &amp; Specs</th>
                    <th className="px-3 py-2.5">Price</th>
                    <th className="px-3 py-2.5">AT / BT / WT / TAT</th>
                    <th className="px-3 py-2.5">Staff</th>
                    <th className="px-3 py-2.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] bg-[var(--bg-panel)]">
                  {filteredOrders.map((order) => {
                    const category =
                      fromApiCategory(order.category) ??
                      extractOrderCategories(order.orderItems)[0] ??
                      null
                    const tatSeconds = computeTurnaroundSeconds(
                      order.createdAt,
                      order.completedAt,
                    )
                    const isPickedUp = order.status === 'PICKED_UP'
                    const isFailedPickup = order.status === 'FAILED_PICKUP'
                    const staffActor = isPickedUp
                      ? (order.pickedUpBy ?? '—')
                      : isFailedPickup
                        ? (order.failedPickupBy ?? order.completedBy ?? '—')
                        : (order.cancelledBy ?? '—')
                    const eventTime = isPickedUp
                      ? formatTimestamp(order.pickedUpAt)
                      : isFailedPickup
                        ? formatTimestamp(order.failedPickupAt)
                        : formatTimestamp(order.createdAt)
                    const statusPillClass = isPickedUp
                      ? 'border-[var(--status-completed-border)] bg-[var(--status-completed-bg)] text-[var(--status-completed-ink)]'
                      : 'border-[var(--status-cancel-border)] bg-[var(--status-cancel-bg)] text-[var(--status-cancel-ink)]'

                    return (
                      <tr
                        key={order.id}
                        className="hover:bg-[var(--bg-well)]"
                      >
                        <td className="px-3 py-2.5 font-mono font-semibold tabular-nums text-[var(--ink-primary)]">
                          #{order.id}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-[var(--ink-muted)]">
                          {order.batchCode ?? '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${statusPillClass}`}
                          >
                            {order.status}
                          </span>
                        </td>
                        <td className="max-w-[140px] truncate px-3 py-2.5 font-medium text-[var(--ink-primary)]">
                          {order.customerName}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-col gap-1">
                            {category ? (
                              <div>
                                <CategoryBadge category={category} />
                              </div>
                            ) : null}
                            <span className="font-medium text-[var(--ink-primary)]">
                              {order.orderItems.join(', ')}
                            </span>
                            {order.specsSummary ? (
                              <span className="text-[11px] text-[var(--ink-muted)]">
                                {order.specsSummary}
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums">
                          <span
                            className={
                              isFailedPickup
                                ? 'font-medium text-[var(--ink-muted)] line-through'
                                : 'font-semibold text-[var(--brand-amber)]'
                            }
                          >
                            {typeof order.price === 'number'
                              ? formatPhp(order.price)
                              : '—'}
                          </span>
                          {isFailedPickup ? (
                            <span className="mt-0.5 block text-[10px] font-semibold tracking-wide text-[var(--status-cancel-ink)] uppercase">
                              Uncollected
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums text-[var(--ink-primary)]">
                          <div className="whitespace-nowrap">
                            AT: {formatTimestamp(order.createdAt)}
                          </div>
                          <div className="whitespace-nowrap">
                            BT: {formatDuration(order.estimatedPrepTime * 60)} ·
                            WT: {formatDuration(order.waitingSeconds)}
                          </div>
                          <div className="whitespace-nowrap">
                            TAT:{' '}
                            {tatSeconds !== null
                              ? formatDuration(tatSeconds)
                              : '—'}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-[var(--ink-muted)]">
                          {staffActor}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
                          {eventTime}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
