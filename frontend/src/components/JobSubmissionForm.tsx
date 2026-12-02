import { AlertCircle, CheckCircle2, Loader2, Trash2 } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { getApiErrorMessage } from '../api/orders'
import {
  formatBatchItemLabel,
  groupBatchByCategory,
  MAX_BATCH_BURST_MINUTES,
  type BatchItem,
  type JobCategory,
} from '../data/labPresets'
import { useCreateOrder } from '../hooks/useOrders'
import type { Order } from '../types/order'
import type { CustomDraftSnapshot } from './CustomJobEntry'

export interface CreatedTicketSummary {
  order: Order
  category: JobCategory
}

interface JobSubmissionFormProps {
  batchItems: readonly BatchItem[]
  totalDurationMinutes: number
  requesterName: string
  onRequesterNameChange: (name: string) => void
  pendingCustomDraft: CustomDraftSnapshot
  onIncludeCustomDraft: () => boolean
  onRemoveItem: (id: string) => void
  onCategorySubmitted: (category: JobCategory) => void
  onClearBatch: () => void
  onTicketsConfirmed: (tickets: CreatedTicketSummary[]) => void
  lastConfirmedTickets: readonly CreatedTicketSummary[]
  onDismissConfirmation: () => void
}

export function JobSubmissionForm({
  batchItems,
  totalDurationMinutes,
  requesterName,
  onRequesterNameChange,
  pendingCustomDraft,
  onIncludeCustomDraft,
  onRemoveItem,
  onCategorySubmitted,
  onClearBatch,
  onTicketsConfirmed,
  lastConfirmedTickets,
  onDismissConfirmation,
}: JobSubmissionFormProps) {
  const requesterId = useId()
  const requesterHintId = `${requesterId}-hint`

  const [validationError, setValidationError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const createOrderMutation = useCreateOrder()

  const categoryGroups = useMemo(
    () => groupBatchByCategory(batchItems),
    [batchItems],
  )
  const clampedDuration = Math.min(totalDurationMinutes, MAX_BATCH_BURST_MINUTES)
  const fillPercent = Math.round(
    (clampedDuration / MAX_BATCH_BURST_MINUTES) * 100,
  )
  const trimmedDraftSnapshot = useMemo(
    () => ({
      filename: pendingCustomDraft.filename.trim(),
      category: pendingCustomDraft.category,
      durationText: pendingCustomDraft.durationText.trim(),
    }),
    [pendingCustomDraft],
  )
  const hasUnsavedCustomInput =
    trimmedDraftSnapshot.filename.length > 0 ||
    trimmedDraftSnapshot.durationText.length > 0

  const isEmpty = batchItems.length === 0
  const hasAnyResettable = !isEmpty || requesterName.trim().length > 0 || hasUnsavedCustomInput

  function handleReset() {
    setValidationError(null)
    if (createOrderMutation.isError) {
      createOrderMutation.reset()
    }
    onClearBatch()
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (hasUnsavedCustomInput) {
      setValidationError(
        trimmedDraftSnapshot.filename.length > 0
          ? `You typed "${trimmedDraftSnapshot.filename}" in Custom File or Machine Job without adding it. Click "Add Custom Job" or include it below before submitting.`
          : 'You have an unfinished custom duration entry. Click "Add Custom Job" or clear it before submitting.',
      )
      return
    }

    if (isEmpty) {
      setValidationError(
        'Select at least one print, photo, 3D print, or CNC item before submitting.',
      )
      return
    }

    if (
      totalDurationMinutes < 1 ||
      totalDurationMinutes > MAX_BATCH_BURST_MINUTES
    ) {
      setValidationError(
        `Total estimated duration must be between 1 and ${MAX_BATCH_BURST_MINUTES} minutes.`,
      )
      return
    }

    setValidationError(null)
    setIsSubmitting(true)

    const trimmedRequester = requesterName.trim()
    const customerName =
      trimmedRequester.length > 0 ? trimmedRequester : 'Station Guest'
    const createdTickets: CreatedTicketSummary[] = []

    try {
      for (const group of categoryGroups) {
        const created = await createOrderMutation.mutateAsync({
          customerName,
          orderItems: group.orderItems,
          estimatedPrepTime: group.totalMinutes,
        })
        createdTickets.push({ order: created, category: group.category })
        onCategorySubmitted(group.category)
      }
      onTicketsConfirmed(createdTickets)
    } catch {
      if (createdTickets.length > 0) {
        onTicketsConfirmed(createdTickets)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const requestError = createOrderMutation.isError
    ? getApiErrorMessage(createOrderMutation.error)
    : null
  const activeValidationError =
    isEmpty || hasUnsavedCustomInput ? validationError : null
  const activeAlert = activeValidationError ?? requestError

  return (
    <section
      id="batch-summary"
      aria-labelledby="batch-sidebar-heading"
      className="min-w-0 overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] lg:sticky lg:top-4 lg:self-start"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-well)] px-4 py-3">
        <h2
          id="batch-sidebar-heading"
          className="text-base font-semibold tracking-tight text-[var(--ink-primary)]"
        >
          Job Batch Summary
        </h2>
        <span className="shrink-0 whitespace-nowrap rounded border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--ink-primary)]">
          {clampedDuration} / {MAX_BATCH_BURST_MINUTES} min
        </span>
      </div>

      <div className="p-4">
        <div
          aria-hidden="true"
          className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]"
        >
          <div
            className={`h-full transition-[width] duration-200 ${
              clampedDuration >= MAX_BATCH_BURST_MINUTES
                ? 'bg-[var(--border-error-strong)]'
                : clampedDuration >= Math.round(MAX_BATCH_BURST_MINUTES * 0.85)
                  ? 'bg-[var(--accent-copper)]'
                  : 'bg-[var(--accent-primary)]'
            }`}
            style={{ width: `${fillPercent}%` }}
          />
        </div>

        {lastConfirmedTickets.length > 0 ? (
          <div
            role="status"
            aria-live="polite"
            className="mb-4 rounded-md border border-[var(--status-completed-border)] bg-[var(--status-completed-bg)] p-3 text-xs text-[var(--status-completed-ink)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <p className="font-semibold">
                    {lastConfirmedTickets.length === 1
                      ? `Ticket #${lastConfirmedTickets[0].order.id} queued`
                      : `${lastConfirmedTickets.length} category tickets queued`}
                  </p>
                  <ul role="list" className="m-0 list-none space-y-0.5 p-0">
                    {lastConfirmedTickets.map(({ order, category }) => (
                      <li key={order.id}>
                        <span className="font-mono font-semibold tabular-nums">
                          Ticket #{order.id}
                        </span>{' '}
                        · {category} ·{' '}
                        <span className="font-mono tabular-nums">
                          {order.estimatedPrepTime} min
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p>
                    Requester:{' '}
                    <strong>{lastConfirmedTickets[0].order.customerName}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onDismissConfirmation}
                className="touch-target shrink-0 rounded px-2 text-xs font-medium underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        ) : null}

        <form
          noValidate
          onSubmit={(e) => {
            void handleSubmit(e)
          }}
          aria-labelledby="batch-sidebar-heading"
          className="flex flex-col gap-4"
        >
          {batchItems.length > 0 ? (
            <ul
              role="list"
              aria-label="Selected batch items"
              className="m-0 flex max-h-[40dvh] list-none flex-col divide-y divide-[var(--border-hairline)] overflow-y-auto rounded-md border border-[var(--border-hairline)] bg-[var(--bg-well)] p-0"
            >
              {batchItems.map((item) => {
                const formattedLabel = formatBatchItemLabel(
                  item.name,
                  item.category,
                  item.quantity,
                )
                const itemTotal = item.burstMinutes * item.quantity
                return (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium leading-snug text-[var(--ink-primary)] wrap-anywhere">
                        {formattedLabel}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
                        {itemTotal} min
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={`Remove ${formattedLabel}`}
                      className="touch-target inline-flex min-w-11 shrink-0 items-center justify-center rounded text-[var(--ink-muted)] transition-colors hover:bg-[var(--status-cancel-bg)] hover:text-[var(--status-cancel-ink)] [@media(pointer:fine)_and_(min-width:768px)]:min-w-8"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-6 text-center text-xs text-[var(--ink-muted)]">
              No job items selected yet. Choose presets or add a custom file to
              calculate estimated duration.
            </div>
          )}

          {categoryGroups.length > 1 ? (
            <div
              role="status"
              className="rounded-md border border-[var(--status-in-progress-border)] bg-[var(--status-in-progress-bg)] px-3 py-2 text-xs text-[var(--status-in-progress-ink)]"
            >
              <p className="font-semibold">
                Auto-split into {categoryGroups.length} equipment tickets
              </p>
              <p className="mt-0.5 leading-relaxed">
                {categoryGroups
                  .map((g) => `${g.category}: ${g.totalMinutes} min`)
                  .join(' · ')}{' '}
                so shorter print jobs are not queued behind longer fabrication
                runs.
              </p>
            </div>
          ) : null}

          <div className="flex items-center justify-between border-y border-[var(--border-hairline)] py-2.5 text-sm">
            <span className="font-medium text-[var(--ink-muted)]">
              Total Est. Duration
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-[var(--ink-primary)]">
              {clampedDuration} min
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={requesterId}
              className="text-xs font-medium text-[var(--ink-primary)]"
            >
              Requester Name (optional)
            </label>
            <span
              id={requesterHintId}
              className="text-[11px] text-[var(--ink-muted)]"
            >
              Leave blank to submit automatically as Station Guest.
            </span>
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
                if (createOrderMutation.isError) {
                  createOrderMutation.reset()
                }
              }}
              aria-describedby={requesterHintId}
              className="min-h-11 w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-2 text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors hover:border-[var(--border-control-hover)] sm:text-sm"
            />
          </div>

          {activeAlert ? (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-md border border-[var(--border-error-strong)] bg-[var(--status-cancel-bg)] px-3 py-2 text-xs text-[var(--status-cancel-ink)]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{activeAlert}</span>
              </div>
              {hasUnsavedCustomInput &&
              trimmedDraftSnapshot.filename.length > 0 ? (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      const ok = onIncludeCustomDraft()
                      if (ok) {
                        setValidationError(null)
                      }
                    }}
                    className="touch-target rounded border border-[var(--border-error-strong)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold text-[var(--status-cancel-ink)] hover:bg-[var(--bg-subtle)]"
                  >
                    Add Custom File to Batch
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <button
              type="submit"
              disabled={isEmpty || isSubmitting}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-muted)]"
            >
              {isSubmitting ? (
                <>
                  <span
                    className="inline-flex motion-safe:animate-spin"
                    aria-hidden="true"
                  >
                    <Loader2 className="size-4" />
                  </span>
                  <span>Submitting...</span>
                </>
              ) : categoryGroups.length > 1 ? (
                <span>Submit {categoryGroups.length} Separate Tickets</span>
              ) : (
                <span>Submit Job</span>
              )}
            </button>

            {isEmpty ? (
              <p className="text-center text-[11px] text-[var(--ink-muted)]">
                Select at least 1 preset or custom job to submit.
              </p>
            ) : null}

            {hasAnyResettable ? (
              <button
                type="button"
                onClick={handleReset}
                disabled={isSubmitting}
                className="touch-target inline-flex w-full items-center justify-center rounded-md px-3 py-1.5 text-xs font-medium text-[var(--ink-muted)] underline transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel / Clear Batch
              </button>
            ) : null}
          </div>
        </form>
      </div>
    </section>
  )
}
