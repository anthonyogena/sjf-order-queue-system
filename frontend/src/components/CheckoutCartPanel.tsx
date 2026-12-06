import {
  AlertCircle,
  Clock,
  Loader2,
  Maximize2,
  Paperclip,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { getApiErrorMessage } from '../api/orders'
import { useCheckoutOrders } from '../hooks/useOrders'
import type { CheckoutItemPayload, CheckoutResponse } from '../types/order'
import { formatPhp } from '../utils/formatters'
import { generateGuestClaimCode } from '../utils/guestCode'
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

function CartItemRow({
  item,
  onEdit,
  onRemove,
}: {
  item: CartItem
  onEdit: (item: CartItem) => void
  onRemove: (id: string) => void
}) {
  return (
    <li className="flex items-start justify-between gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-well)] px-3 py-2.5 transition-colors hover:bg-[var(--bg-selected)]">
      <button
        type="button"
        onClick={() => onEdit(item)}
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
              <span className="max-w-[130px] truncate">{item.fileName}</span>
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
        onClick={() => onRemove(item.id)}
        aria-label={`Remove ${item.title}`}
        className="touch-target inline-flex min-w-9 shrink-0 items-center justify-center rounded text-[var(--ink-muted)] transition-colors hover:bg-[var(--status-cancel-bg)] hover:text-[var(--status-cancel-ink)]"
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>
    </li>
  )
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
  const expandTitleId = `${requesterId}-expand-title`
  const [validationError, setValidationError] = useState<string | null>(null)
  const [isExpanded, setIsExpanded] = useState(false)

  const checkoutMutation = useCheckoutOrders()
  const showExpandModal = isExpanded && cartItems.length > 0

  useEffect(() => {
    if (!showExpandModal) {
      return
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsExpanded(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showExpandModal])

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
      trimmedName.length > 0 ? trimmedName : generateGuestClaimCode('Guest')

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

  const ticketSummaryHeading =
    cartItems.length === 1
      ? '1 job ticket'
      : `${cartItems.length} separate job tickets`
  const durationSummaryText = hasPendingQuote
    ? quotedItems.length > 0
      ? `${totalDurationMinutes} min + TBD`
      : 'TBD (Staff Review)'
    : `${totalDurationMinutes} min`
  const priceSummaryText = hasPendingQuote
    ? quotedItems.length > 0
      ? `${formatPhp(totalPricePhp)} + TBD`
      : '₱ TBD'
    : formatPhp(totalPricePhp)

  return (
    <>
      <section
        id="checkout-cart"
        aria-labelledby="checkout-cart-heading"
        className="flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)]"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-well)] px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <ShoppingCart
              className="size-4 shrink-0 text-[var(--brand-amber)]"
              aria-hidden="true"
            />
            <h2
              id="checkout-cart-heading"
              className="truncate text-sm font-semibold tracking-tight text-[var(--ink-primary)] sm:text-base"
            >
              Checkout Cart
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {cartItems.length > 3 ? (
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                aria-label="Expand checkout cart"
                className="inline-flex items-center gap-1 rounded border border-[var(--border-control)] bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-selected)]"
              >
                <Maximize2 className="size-3 shrink-0" aria-hidden="true" />
                <span>Expand</span>
              </button>
            ) : null}
            <span className="shrink-0 whitespace-nowrap rounded border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--ink-primary)]">
              {cartItems.length} {cartItems.length === 1 ? 'job' : 'jobs'}
            </span>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col p-4">
          <form
            noValidate
            onSubmit={(e) => {
              void handleSubmit(e)
            }}
            aria-labelledby="checkout-cart-heading"
            className="flex min-h-0 flex-1 flex-col gap-3"
          >
            {cartItems.length > 0 ? (
              <ul
                role="list"
                aria-label="Checkout cart items"
                className="m-0 max-h-[290px] min-h-0 flex-1 list-none space-y-2.5 overflow-y-auto p-0 pr-1"
              >
                {cartItems.map((item) => (
                  <CartItemRow
                    key={item.id}
                    item={item}
                    onEdit={onEditItem}
                    onRemove={onRemoveItem}
                  />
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

            {cartItems.length > 0 ? (
              <div
                role="status"
                className="rounded-md border border-[var(--status-in-progress-border)] bg-[var(--status-in-progress-bg)] px-3 py-2 text-xs text-[var(--status-in-progress-ink)]"
              >
                <p className="font-semibold">{ticketSummaryHeading}</p>
                <p className="mt-0.5 leading-relaxed">
                  Quick prints finish early without waiting on longer 3D or CNC
                  jobs.
                </p>
              </div>
            ) : null}

            <div className="space-y-1.5 border-y border-[var(--border-hairline)] py-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[var(--ink-muted)]">
                  Total Est. Duration
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-[var(--ink-primary)]">
                  {durationSummaryText}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--ink-primary)]">
                  Total Payable
                </span>
                <span className="font-mono text-base font-bold tabular-nums text-[var(--brand-amber)]">
                  {priceSummaryText}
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
              placeholder="e.g., Juan Dela Cruz (optional)"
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
              Leave blank to auto-assign a unique Guest Claim Code (e.g., Guest
              #7K2).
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

    {showExpandModal ? (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setIsExpanded(false)
          }
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={expandTitleId}
          className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-well)] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <ShoppingCart
                className="size-4 text-[var(--brand-amber)]"
                aria-hidden="true"
              />
              <h3
                id={expandTitleId}
                className="text-base font-bold tracking-tight text-[var(--ink-primary)]"
              >
                All Cart Jobs ({cartItems.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              aria-label="Close expanded cart"
              className="touch-target inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 pt-4 pb-6">
            <ul role="list" className="m-0 list-none space-y-2.5 p-0">
              {cartItems.map((item) => (
                <CartItemRow
                  key={`expanded-${item.id}`}
                  item={item}
                  onEdit={(target) => {
                    setIsExpanded(false)
                    onEditItem(target)
                  }}
                  onRemove={onRemoveItem}
                />
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] bg-[var(--bg-well)] px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span>
                Est. Duration:{' '}
                <strong className="font-mono tabular-nums text-[var(--ink-primary)]">
                  {durationSummaryText}
                </strong>
              </span>
              <span>
                Total Payable:{' '}
                <strong className="font-mono text-sm tabular-nums text-[var(--brand-amber)]">
                  {priceSummaryText}
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="touch-target rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    ) : null}
    </>
  )
}
