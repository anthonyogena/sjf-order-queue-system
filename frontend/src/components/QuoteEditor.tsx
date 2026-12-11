import { Loader2, Pencil, X } from 'lucide-react'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { getApiErrorMessage } from '../api/orders'
import { useUpdateOrderQuote } from '../hooks/useOrders'
import type { Order } from '../types/order'
import { formatPhp } from '../utils/formatters'

function hasCustomRequest(order: Order): boolean {
  return (order.specsSummary ?? '').toLowerCase().includes('custom request')
}

interface QuotePriceControlProps {
  order: Order
  prefix?: string
  className?: string
}

export function QuotePriceControl({
  order,
  prefix = '',
  className = '',
}: QuotePriceControlProps) {
  const [isOpen, setIsOpen] = useState(false)
  const hasPositivePrice = typeof order.price === 'number' && order.price > 0
  const needsAttention = !hasPositivePrice || hasCustomRequest(order)

  return (
    <div className={`flex flex-wrap items-center justify-end gap-1.5 ${className}`}>
      {hasPositivePrice ? (
        <span className="font-mono text-xs font-bold tabular-nums text-[var(--brand-amber)]">
          {prefix}
          {formatPhp(order.price)}
        </span>
      ) : null}

      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={
          hasPositivePrice
            ? `Edit quote for ticket #${order.id}`
            : `Set quote for ticket #${order.id}`
        }
        title={hasPositivePrice ? 'Edit quote' : 'Set quote'}
        className={
          needsAttention
            ? 'touch-target inline-flex items-center gap-1 rounded border border-[var(--brand-amber)] bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900 transition-colors hover:bg-amber-100'
            : 'touch-target inline-flex size-7 items-center justify-center rounded border border-transparent text-[var(--ink-muted)] transition-colors hover:border-[var(--border-control)] hover:bg-[var(--bg-subtle)] hover:text-[var(--brand-amber)]'
        }
      >
        <Pencil className="size-3" aria-hidden="true" />
        {needsAttention ? <span>Set Quote</span> : null}
      </button>

      {isOpen ? (
        <QuoteEditorModal order={order} onClose={() => setIsOpen(false)} />
      ) : null}
    </div>
  )
}

function QuoteEditorModal({
  order,
  onClose,
}: {
  order: Order
  onClose: () => void
}) {
  const headingId = useId()
  const priceInputId = useId()
  const burstInputId = useId()
  const showBurstInput = order.status === 'PENDING'
  const [priceInput, setPriceInput] = useState(
    typeof order.price === 'number' && order.price > 0
      ? order.price.toFixed(2)
      : '',
  )
  const [burstInput, setBurstInput] = useState(
    showBurstInput ? String(order.estimatedPrepTime ?? '') : '',
  )
  const [error, setError] = useState<string | null>(null)
  const quoteMutation = useUpdateOrderQuote()

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const parsedPrice = Number(priceInput)
  const isPriceValid =
    priceInput.trim() !== '' &&
    Number.isFinite(parsedPrice) &&
    parsedPrice >= 0
  const trimmedBurst = burstInput.trim()
  const parsedBurst = Number(trimmedBurst)
  const isBurstValid =
    !showBurstInput ||
    trimmedBurst === '' ||
    (Number.isInteger(parsedBurst) && parsedBurst >= 1)
  const canSubmit = isPriceValid && isBurstValid && !quoteMutation.isPending

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) {
      return
    }
    setError(null)

    const payload: { quotedPricePhp: number; burstTimeMinutes?: number } = {
      quotedPricePhp: parsedPrice,
    }
    if (showBurstInput && trimmedBurst !== '') {
      payload.burstTimeMinutes = parsedBurst
    }

    quoteMutation.mutate(
      { id: order.id, payload },
      {
        onSuccess: onClose,
        onError: (err) => setError(getApiErrorMessage(err)),
      },
    )
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-well)] px-5 py-3.5">
          <div className="min-w-0">
            <h2
              id={headingId}
              className="truncate text-sm font-bold tracking-tight text-[var(--ink-primary)]"
            >
              Custom Quote · Ticket #{order.id}
            </h2>
            <p className="mt-0.5 truncate text-[11px] text-[var(--ink-muted)]">
              {order.customerName}
              {order.specsSummary ? ` · ${order.specsSummary}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quote editor"
            className="touch-target inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          <div>
            <label
              htmlFor={priceInputId}
              className="block text-[11px] font-semibold text-[var(--ink-primary)]"
            >
              Quoted Price (₱)
            </label>
            <div className="relative mt-1">
              <span
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-sm text-[var(--ink-muted)]"
                aria-hidden="true"
              >
                ₱
              </span>
              <input
                id={priceInputId}
                type="text"
                inputMode="decimal"
                autoFocus
                value={priceInput}
                onChange={(event) => setPriceInput(event.target.value)}
                placeholder="0.00"
                className="h-9 w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-well)] pr-3 pl-7 font-mono text-sm tabular-nums text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
              />
            </div>
            {!isPriceValid && priceInput.trim() !== '' ? (
              <p className="mt-1 text-[11px] font-medium text-[var(--status-cancel-ink)]">
                Enter a price of ₱0.00 or more.
              </p>
            ) : null}
          </div>

          {showBurstInput ? (
            <div>
              <label
                htmlFor={burstInputId}
                className="block text-[11px] font-semibold text-[var(--ink-primary)]"
              >
                Est. Machine Time (min)
              </label>
              <input
                id={burstInputId}
                type="number"
                min={1}
                step={1}
                value={burstInput}
                onChange={(event) => setBurstInput(event.target.value)}
                placeholder="Optional"
                className="mt-1 h-9 w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-well)] px-3 font-mono text-sm tabular-nums text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
              />
              {!isBurstValid ? (
                <p className="mt-1 text-[11px] font-medium text-[var(--status-cancel-ink)]">
                  Machine time must be at least 1 minute.
                </p>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="rounded border border-[var(--status-cancel-border)] bg-[var(--status-cancel-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--status-cancel-ink)]"
            >
              {error}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 border-t border-[var(--border-hairline)] pt-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="touch-target inline-flex items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-panel)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="touch-target inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {quoteMutation.isPending ? (
                <>
                  <span
                    className="inline-flex motion-safe:animate-spin"
                    aria-hidden="true"
                  >
                    <Loader2 className="size-3.5" />
                  </span>
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Quote</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
