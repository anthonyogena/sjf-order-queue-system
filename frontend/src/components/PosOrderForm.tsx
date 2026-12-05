import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { getApiErrorMessage } from '../api/orders'
import { MAX_BATCH_BURST_MINUTES } from '../data/labPresets'
import { useCreateOrder } from '../hooks/useOrders'

const DURATION_PRESETS = [1, 3, 15, 45, 90] as const

interface FormErrors {
  items?: string
  durationMinutes?: string
}

interface CreatedConfirmation {
  id: number
  customerName: string
}

function parseOrderItemsInput(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
}

function validateJobFields(
  itemsRaw: string,
  durationRaw: string,
): {
  errors: FormErrors
  parsedItems: string[]
  parsedDuration?: number
} {
  const errors: FormErrors = {}
  const parsedItems = parseOrderItemsInput(itemsRaw)

  if (parsedItems.length === 0) {
    errors.items = 'Enter at least one job item or filename.'
  }

  const trimmedDuration = durationRaw.trim()
  const parsedDuration = Number(trimmedDuration)
  if (
    !/^\d+$/.test(trimmedDuration) ||
    parsedDuration < 1 ||
    parsedDuration > MAX_BATCH_BURST_MINUTES
  ) {
    errors.durationMinutes = `Enter a whole number between 1 and ${MAX_BATCH_BURST_MINUTES} minutes.`
  }

  return {
    errors,
    parsedItems,
    parsedDuration: errors.durationMinutes ? undefined : parsedDuration,
  }
}

export function PosOrderForm() {
  const baseId = useId()
  const requesterNameId = `${baseId}-requester-name`
  const itemsId = `${baseId}-items`
  const itemsHintId = `${baseId}-items-hint`
  const durationId = `${baseId}-duration`

  const itemsRef = useRef<HTMLTextAreaElement>(null)
  const durationRef = useRef<HTMLInputElement>(null)

  const [requesterName, setRequesterName] = useState('')
  const [items, setItems] = useState('')
  const [durationMinutes, setDurationMinutes] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})
  const [confirmation, setConfirmation] =
    useState<CreatedConfirmation | null>(null)

  const createOrderMutation = useCreateOrder()

  function updateField(
    setter: (value: string) => void,
    field: keyof FormErrors | 'requesterName',
    value: string,
  ) {
    setter(value)
    if (field !== 'requesterName') {
      setErrors((prev) => {
        if (!prev[field]) {
          return prev
        }
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
    if (createOrderMutation.isError) {
      createOrderMutation.reset()
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const {
      errors: nextErrors,
      parsedItems,
      parsedDuration,
    } = validateJobFields(items, durationMinutes)

    if (
      nextErrors.items ||
      nextErrors.durationMinutes ||
      parsedDuration === undefined
    ) {
      setErrors(nextErrors)
      if (nextErrors.items) {
        itemsRef.current?.focus()
      } else if (nextErrors.durationMinutes) {
        durationRef.current?.focus()
      }
      return
    }

    setErrors({})
    setConfirmation(null)

    const trimmedName = requesterName.trim()
    const customerName =
      trimmedName.length > 0 ? trimmedName : 'Station Guest'

    createOrderMutation.mutate(
      {
        customerName,
        orderItems: parsedItems,
        estimatedPrepTime: parsedDuration,
      },
      {
        onSuccess: (created) => {
          setRequesterName('')
          setItems('')
          setDurationMinutes('')
          setErrors({})
          setConfirmation({
            id: created.id,
            customerName: created.customerName,
          })
        },
      },
    )
  }

  const requestErrorMessage = createOrderMutation.isError
    ? getApiErrorMessage(createOrderMutation.error)
    : null

  const fieldClass = (hasError: boolean) =>
    `min-h-11 w-full rounded-md border bg-[var(--bg-panel)] px-3 py-2 text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors sm:text-sm ${
      hasError
        ? 'border-[var(--border-error-strong)]'
        : 'border-[var(--border-control)] hover:border-[var(--border-control-hover)]'
    }`

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-labelledby="manual-intake-heading"
      className="flex flex-col gap-3.5"
    >
      <div className="flex flex-col gap-1">
        <label
          htmlFor={requesterNameId}
          className="text-xs font-medium text-[var(--ink-primary)]"
        >
          Requester Name (optional)
        </label>
        <input
          id={requesterNameId}
          name="requesterName"
          type="text"
          autoComplete="name"
          enterKeyHint="next"
          placeholder="Station Guest"
          value={requesterName}
          onChange={(e) =>
            updateField(setRequesterName, 'requesterName', e.target.value)
          }
          className={fieldClass(false)}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label
          htmlFor={itemsId}
          className="text-xs font-medium text-[var(--ink-primary)]"
        >
          Job Items / Filenames{' '}
          <span aria-hidden="true" className="text-[var(--status-cancel-ink)]">
            *
          </span>
        </label>
        <textarea
          ref={itemsRef}
          id={itemsId}
          name="orderItems"
          rows={3}
          required
          placeholder="gear_mount_v2.stl (3D Print)"
          value={items}
          onChange={(e) => updateField(setItems, 'items', e.target.value)}
          aria-invalid={Boolean(errors.items)}
          aria-describedby={
            errors.items ? `${itemsHintId} ${itemsId}-error` : itemsHintId
          }
          className={fieldClass(Boolean(errors.items))}
        />
        <span
          id={itemsHintId}
          className="text-[11px] leading-snug text-[var(--ink-muted)]"
        >
          One job item or filename per line (commas are preserved).
        </span>
        {errors.items ? (
          <p
            id={`${itemsId}-error`}
            className="text-xs text-[var(--status-cancel-ink)] wrap-anywhere"
          >
            {errors.items}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={durationId}
          className="text-xs font-medium text-[var(--ink-primary)]"
        >
          Est. Duration (minutes){' '}
          <span aria-hidden="true" className="text-[var(--status-cancel-ink)]">
            *
          </span>
        </label>
        <input
          ref={durationRef}
          id={durationId}
          name="estimatedPrepTime"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          enterKeyHint="done"
          required
          placeholder="45"
          value={durationMinutes}
          onChange={(e) =>
            updateField(setDurationMinutes, 'durationMinutes', e.target.value)
          }
          aria-invalid={Boolean(errors.durationMinutes)}
          aria-describedby={
            errors.durationMinutes ? `${durationId}-error` : undefined
          }
          className={`${fieldClass(Boolean(errors.durationMinutes))} font-mono tabular-nums`}
        />

        <div
          role="group"
          aria-label="Quick duration presets"
          className="grid grid-cols-5 gap-1.5 pt-0.5"
        >
          {DURATION_PRESETS.map((minutes) => {
            const isSelected = durationMinutes.trim() === String(minutes)
            return (
              <button
                key={minutes}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  updateField(
                    setDurationMinutes,
                    'durationMinutes',
                    String(minutes),
                  )
                }
                className={`touch-target rounded border px-1.5 py-1 font-mono text-xs font-medium tabular-nums transition-colors ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                    : 'border-[var(--border-control)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:border-[var(--border-control-hover)]'
                }`}
              >
                {minutes}m
              </button>
            )
          })}
        </div>

        {errors.durationMinutes ? (
          <p
            id={`${durationId}-error`}
            className="text-xs text-[var(--status-cancel-ink)] wrap-anywhere"
          >
            {errors.durationMinutes}
          </p>
        ) : null}
      </div>

      {requestErrorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-[var(--border-error-strong)] bg-[var(--status-cancel-bg)] px-3 py-2 text-xs text-[var(--status-cancel-ink)]"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 wrap-anywhere">
            {requestErrorMessage}
          </span>
        </div>
      ) : null}

      {confirmation ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start justify-between gap-2 rounded-md border border-[var(--status-completed-border)] bg-[var(--status-completed-bg)] px-3 py-2 text-xs text-[var(--status-completed-ink)]"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2">
            <CheckCircle2
              className="mt-0.5 size-3.5 shrink-0"
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 wrap-anywhere">
              Ticket{' '}
              <span className="font-mono font-semibold tabular-nums">
                #{confirmation.id}
              </span>{' '}
              queued for {confirmation.customerName}.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setConfirmation(null)}
            className="touch-target shrink-0 rounded px-2 font-medium underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={createOrderMutation.isPending}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[var(--ink-muted)]"
      >
        {createOrderMutation.isPending ? (
          <>
            <span
              className="inline-flex motion-safe:animate-spin"
              aria-hidden="true"
            >
              <Loader2 className="size-4" />
            </span>
            <span>Queueing Job...</span>
          </>
        ) : (
          <span>Queue Lab Job</span>
        )}
      </button>
    </form>
  )
}
