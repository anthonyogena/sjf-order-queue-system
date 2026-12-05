import {
  AlertCircle,
  Clock,
  Loader2,
  Paperclip,
  ShoppingCart,
  Trash2,
} from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { getApiErrorMessage } from '../api/orders'
import { useCheckoutOrders } from '../hooks/useOrders'
import type { CheckoutItemPayload, CheckoutResponse } from '../types/order'
import { formatPhp } from '../utils/formatters'
import { toApiCategory, type CartItem } from '../utils/pricing'
import { CategoryBadge } from './CategoryBadge'

interface CheckoutCartPanelProps {
  cartItems: readonly CartItem[]
  requesterName: string
  onRequesterNameChange: (name: string) => void
  onEditItem: (item: CartItem) => void
  onRemoveItem: (id: string) => void
  onClearCart: () => void
  onCheckoutSuccess: (response: CheckoutResponse) => void
}

export function CheckoutCartPanel({
  cartItems,
  requesterName,
  onRequesterNameChange,
  onEditItem,
  onRemoveItem,
  onClearCart,
  onCheckoutSuccess,
}: CheckoutCartPanelProps) {
  const requesterId = useId()
  const requesterHintId = `${requesterId}-hint`
  const [validationError, setValidationError] = useState<string | null>(null)

  const checkoutMutation = useCheckoutOrders()

  const quotedItems = useMemo(
    () => cartItems.filter((item) => !item.customJob),
    [cartItems],
  )
  const hasPendingQuote = useMemo(
    () => cartItems.some((item) => Boolean(item.customJob)),
    [cartItems],
  )

  const totalDurationMinutes = useMemo(
    () => quotedItems.reduce((sum, item) => sum + item.burstMinutes, 0),
    [quotedItems],
  )
  const totalPricePhp = useMemo(
    () => quotedItems.reduce((sum, item) => sum + item.pricePhp, 0),
    [quotedItems],
  )

  const isEmpty = cartItems.length === 0
  const hasResettable = !isEmpty || requesterName.trim().length > 0

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isEmpty) {
      setValidationError(
        'Configure at least one print, photo, 3D print, or CNC job before checking out.',
      )
      return
    }

    setValidationError(null)
    const trimmedName = requesterName.trim()
    const customerName =
      trimmedName.length > 0 ? trimmedName : 'Station Guest'

    const files: File[] = []
    const items: CheckoutItemPayload[] = cartItems.map((item) => {
      let fileIndex: number | null = null
      if (item.file) {
        fileIndex = files.length
        files.push(item.file)
      }
      return {
        title: item.title,
        category: toApiCategory(item.specs.category),
        specsSummary: item.specsSummary,
        estimatedPrepTime: item.burstMinutes,
        price: item.pricePhp,
        fileIndex,
      }
    })

    try {
      const response = await checkoutMutation.mutateAsync({
        payload: { customerName, items },
        files,
      })
      onCheckoutSuccess(response)
    } catch {
      // Request error is surfaced via checkoutMutation.error
    }
  }

  const requestError = checkoutMutation.isError
    ? getApiErrorMessage(checkoutMutation.error)
    : null
  const activeAlert = validationError ?? requestError

  return (
    <section
      id="checkout-cart"
      aria-labelledby="checkout-cart-heading"
      className="flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-well)] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <ShoppingCart
            className="size-4 text-[var(--brand-amber)]"
            aria-hidden="true"
          />
          <h2
            id="checkout-cart-heading"
            className="text-sm font-semibold tracking-tight text-[var(--ink-primary)] sm:text-base"
          >
            Checkout Cart
          </h2>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--ink-primary)]">
          {cartItems.length} {cartItems.length === 1 ? 'job' : 'jobs'}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <form
          noValidate
          onSubmit={(e) => {
            void handleSubmit(e)
          }}
          aria-labelledby="checkout-cart-heading"
          className="flex flex-1 flex-col gap-3"
        >
          {cartItems.length > 0 ? (
            <ul
              role="list"
              aria-label="Checkout cart items"
              className="m-0 flex min-h-[180px] flex-1 list-none flex-col divide-y divide-[var(--border-hairline)] overflow-y-auto rounded-md border border-[var(--border-hairline)] bg-[var(--bg-well)] p-0"
            >
              {cartItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-2 px-3 py-2.5 transition-colors hover:bg-[var(--bg-selected)]"
                >
                  <button
                    type="button"
                    onClick={() => onEditItem(item)}
                    aria-label={`Edit ${item.title}`}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CategoryBadge category={item.specs.category} />
                      {item.fileName ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--ink-muted)]">
                          <Paperclip
                            className="size-3 shrink-0 text-[var(--brand-amber)]"
                            aria-hidden="true"
                          />
                          <span className="max-w-[130px] truncate">
                            {item.fileName}
                          </span>
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs font-semibold leading-snug text-[var(--ink-primary)] wrap-anywhere">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[var(--ink-muted)] wrap-anywhere">
                      {item.specsSummary}
                    </p>
                    {item.customJob ? (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-950">
                          <Clock className="size-2.5 shrink-0" aria-hidden="true" />
                          <span>Quote &amp; Duration Pending Staff Review</span>
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-[var(--brand-amber)]">
                          ₱ TBD — Quoted by lab staff before production
                        </span>
                        <span className="ml-auto font-sans text-[10px] font-medium text-[var(--ink-muted)] underline">
                          Edit specs
                        </span>
                      </div>
                    ) : (
                      <div className="mt-1 flex items-center gap-2 font-mono text-[11px] font-semibold tabular-nums">
                        <span className="text-[var(--ink-primary)]">
                          {item.burstMinutes} min
                        </span>
                        <span className="text-[var(--ink-muted)]">·</span>
                        <span className="text-[var(--brand-amber)]">
                          {formatPhp(item.pricePhp)}
                        </span>
                        <span className="ml-auto font-sans text-[10px] font-medium text-[var(--ink-muted)] underline">
                          Edit specs
                        </span>
                      </div>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`Remove ${item.title}`}
                    className="touch-target inline-flex min-w-9 shrink-0 items-center justify-center rounded text-[var(--ink-muted)] transition-colors hover:bg-[var(--status-cancel-bg)] hover:text-[var(--status-cancel-ink)]"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-8 text-center text-xs leading-relaxed text-[var(--ink-muted)]">
              <span>
                Your checkout cart is empty. Click{' '}
                <strong>Configure &amp; Add</strong> on any service or{' '}
                <strong>Request Custom Job</strong> to build your order.
              </span>
            </div>
          )}

          {cartItems.length > 1 ? (
            <div
              role="status"
              className="rounded-md border border-[var(--status-in-progress-border)] bg-[var(--status-in-progress-bg)] px-3 py-2 text-xs text-[var(--status-in-progress-ink)]"
            >
              <p className="font-semibold">
                Splits into {cartItems.length} independent SJF tickets
              </p>
              <p className="mt-0.5 leading-relaxed">
                Short prints run right away without waiting behind longer 3D or
                CNC jobs.
              </p>
            </div>
          ) : null}

          <div className="space-y-1.5 border-y border-[var(--border-hairline)] py-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium text-[var(--ink-muted)]">
                Total Est. Duration
              </span>
              <span className="font-mono text-sm font-semibold tabular-nums text-[var(--ink-primary)]">
                {hasPendingQuote
                  ? quotedItems.length > 0
                    ? `${totalDurationMinutes} min + TBD`
                    : 'TBD (Staff Review)'
                  : `${totalDurationMinutes} min`}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[var(--ink-primary)]">
                Total Payable
              </span>
              <span className="font-mono text-base font-bold tabular-nums text-[var(--brand-amber)]">
                {hasPendingQuote
                  ? quotedItems.length > 0
                    ? `${formatPhp(totalPricePhp)} + TBD`
                    : '₱ TBD'
                  : formatPhp(totalPricePhp)}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor={requesterId}
              className="text-xs font-medium text-[var(--ink-primary)]"
            >
              Requester Name (optional)
            </label>
            <input
              id={requesterId}
              name="requesterName"
              type="text"
              autoComplete="name"
              enterKeyHint="done"
              placeholder="Station Guest"
              value={requesterName}
              onChange={(e) => {
                onRequesterNameChange(e.target.value)
                if (checkoutMutation.isError) {
                  checkoutMutation.reset()
                }
              }}
              aria-describedby={requesterHintId}
              className="h-11 w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-2 text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors hover:border-[var(--border-control-hover)] sm:text-sm"
            />
            <p
              id={requesterHintId}
              className="text-[11px] leading-snug text-[var(--ink-muted)]"
            >
              Leave blank to submit automatically as Station Guest.
            </p>
          </div>

          {activeAlert ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-[var(--border-error-strong)] bg-[var(--status-cancel-bg)] px-3 py-2 text-xs text-[var(--status-cancel-ink)]"
            >
              <AlertCircle
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 wrap-anywhere">
                {activeAlert}
              </span>
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <button
              type="submit"
              disabled={isEmpty || checkoutMutation.isPending}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-muted)]"
            >
              {checkoutMutation.isPending ? (
                <>
                  <span
                    className="inline-flex motion-safe:animate-spin"
                    aria-hidden="true"
                  >
                    <Loader2 className="size-4" />
                  </span>
                  <span>Submitting Checkout...</span>
                </>
              ) : (
                <span>Checkout &amp; Submit Job</span>
              )}
            </button>

            {hasResettable ? (
              <button
                type="button"
                onClick={() => {
                  setValidationError(null)
                  checkoutMutation.reset()
                  onClearCart()
                }}
                disabled={checkoutMutation.isPending}
                className="touch-target inline-flex w-full items-center justify-center rounded-md px-3 py-1.5 text-xs font-medium text-[var(--ink-muted)] underline transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Clear Cart
              </button>
            ) : null}
          </div>
        </form>
      </div>
    </section>
  )
}
