import { CheckCircle2, X } from 'lucide-react'
import { useEffect, useId } from 'react'
import type { CheckoutResponse, Order } from '../types/order'
import { formatPhp } from '../utils/formatters'
import { fromApiCategory } from '../utils/pricing'
import { CategoryBadge } from './CategoryBadge'
import { PrintForgeBrand } from './PrintForgeBrand'

function isPendingQuoteOrder(order: Order): boolean {
  return (
    Boolean(order.specsSummary?.startsWith('Custom Request ·')) &&
    Number(order.price ?? 0) === 0
  )
}

interface ClaimStubModalProps {
  receipt: CheckoutResponse
  onClose: () => void
  onNextCustomer: () => void
}

export function ClaimStubModal({
  receipt,
  onClose,
  onNextCustomer,
}: ClaimStubModalProps) {
  const headingId = useId()

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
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
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b-2 border-[var(--brand-amber)] bg-[var(--bg-well)] px-5 py-3.5">
          <PrintForgeBrand variant="lockup" size="sm" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close claim stub"
            className="touch-target inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 pt-4 pb-5">
          <div className="flex items-start gap-2.5 rounded-lg border border-[var(--status-completed-border)] bg-[var(--status-completed-bg)] p-3 text-[var(--status-completed-ink)]">
            <CheckCircle2
              className="mt-0.5 size-5 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <h2 id={headingId} className="text-sm font-bold">
                Digital Claim Stub Issued
              </h2>
              <p className="mt-0.5 text-xs">
                Present batch code{' '}
                <strong className="font-mono">{receipt.batchCode}</strong> at
                the PrintForge counter when your tickets are ready for pickup.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-well)] p-3 text-xs">
            <div className="min-w-0">
              <span className="text-[11px] text-[var(--ink-muted)]">
                Batch Code
              </span>
              <p className="truncate font-mono text-sm font-bold text-[var(--ink-primary)]">
                {receipt.batchCode}
              </p>
            </div>
            <div className="min-w-0">
              <span className="text-[11px] text-[var(--ink-muted)]">
                Requester
              </span>
              <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                {receipt.customerName}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              Machine Tickets ({receipt.tickets.length})
            </h3>
            <ul
              role="list"
              className="m-0 max-h-60 list-none divide-y divide-[var(--border-hairline)] overflow-y-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-0"
            >
              {receipt.tickets.map(({ order, queuePosition }) => {
                const category = fromApiCategory(order.category)
                const pendingQuote = isPendingQuoteOrder(order)
                return (
                  <li
                    key={order.id}
                    className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold tabular-nums text-[var(--ink-primary)]">
                          Ticket #{order.id}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                            queuePosition === 1
                              ? 'bg-[var(--accent-primary)] text-white'
                              : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-muted)]'
                          }`}
                        >
                          {queuePosition === 1
                            ? '#1 Next'
                            : `Queue #${queuePosition}`}
                        </span>
                        {category ? <CategoryBadge category={category} /> : null}
                      </div>
                      <p className="mt-1 font-medium text-[var(--ink-primary)] wrap-anywhere">
                        {order.orderItems.join(', ')}
                      </p>
                      {order.specsSummary ? (
                        <p className="mt-0.5 text-[11px] text-[var(--ink-muted)] wrap-anywhere">
                          {order.specsSummary}
                        </p>
                      ) : null}
                    </div>

                    <div className="shrink-0 text-right font-mono tabular-nums">
                      {pendingQuote ? (
                        <>
                          <p className="font-semibold text-amber-900">
                            Staff Review
                          </p>
                          <p className="font-bold text-[var(--brand-amber)]">
                            ₱ TBD
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="font-semibold text-[var(--ink-primary)]">
                            {order.estimatedPrepTime} min
                          </p>
                          <p className="font-bold text-[var(--brand-amber)]">
                            {formatPhp(order.price)}
                          </p>
                        </>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
            <div>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Total Est. Duration:{' '}
                <span className="font-mono font-semibold text-[var(--ink-primary)]">
                  {receipt.totalEstimatedMinutes} min
                </span>
              </p>
              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                Total Due at Pickup
              </p>
            </div>
            <p className="font-mono text-xl font-bold tabular-nums text-[var(--brand-amber)]">
              {formatPhp(receipt.totalPrice)}
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-well)] px-5 py-3.5 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onClose}
            className="touch-target inline-flex items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-panel)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-control-hover)] hover:bg-[var(--bg-subtle)]"
          >
            Keep Tracking
          </button>
          <button
            type="button"
            onClick={onNextCustomer}
            className="touch-target inline-flex flex-1 items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            Done / Next Customer
          </button>
        </div>
      </div>
    </div>
  )
}
