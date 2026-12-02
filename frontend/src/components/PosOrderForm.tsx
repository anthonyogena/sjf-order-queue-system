import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { ApiError } from '../api/orders'
import { useCreateOrder } from '../hooks/useOrders'

const PREP_TIME_PRESETS = [2, 5, 10, 15] as const

interface FormErrors {
  customerName?: string
  items?: string
  estimatedPrepTime?: string
}

interface CreatedConfirmation {
  id: number
  customerName: string
}

function validatePosOrderFields(
  customerName: string,
  items: string,
  estimatedPrepTime: string,
): {
  errors: FormErrors
  parsedPrepTime?: number
} {
  const errors: FormErrors = {}

  if (customerName.trim().length === 0) {
    errors.customerName = 'Customer name is required.'
  }

  if (items.trim().length === 0) {
    errors.items = 'Order items are required.'
  }

  const trimmedPrep = estimatedPrepTime.trim()
  const parsedPrepTime = Number(trimmedPrep)
  if (!/^\d+$/.test(trimmedPrep) || parsedPrepTime < 1) {
    errors.estimatedPrepTime = 'Enter a whole number of minutes (1 or more).'
  }

  return {
    errors,
    parsedPrepTime: errors.estimatedPrepTime ? undefined : parsedPrepTime,
  }
}

export function PosOrderForm() {
  const baseId = useId()
  const customerNameId = `${baseId}-customer-name`
  const itemsId = `${baseId}-items`
  const prepTimeId = `${baseId}-prep-time`

  const customerNameRef = useRef<HTMLInputElement>(null)
  const itemsRef = useRef<HTMLTextAreaElement>(null)
  const prepTimeRef = useRef<HTMLInputElement>(null)

  const [customerName, setCustomerName] = useState('')
  const [items, setItems] = useState('')
  const [estimatedPrepTime, setEstimatedPrepTime] = useState('')
  const [errors, setErrors] = useState<FormErrors>({})
  const [confirmation, setConfirmation] =
    useState<CreatedConfirmation | null>(null)

  const createOrderMutation = useCreateOrder()

  useEffect(() => {
    if (!confirmation) {
      return
    }
    const timer = window.setTimeout(() => setConfirmation(null), 5000)
    return () => window.clearTimeout(timer)
  }, [confirmation])

  function updateField(
    setter: (value: string) => void,
    field: keyof FormErrors,
    value: string,
  ) {
    setter(value)
    setErrors((prev) => {
      if (!prev[field]) {
        return prev
      }
      const next = { ...prev }
      delete next[field]
      return next
    })
    if (createOrderMutation.isError) {
      createOrderMutation.reset()
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const { errors: nextErrors, parsedPrepTime } = validatePosOrderFields(
      customerName,
      items,
      estimatedPrepTime,
    )

    if (
      nextErrors.customerName ||
      nextErrors.items ||
      nextErrors.estimatedPrepTime ||
      parsedPrepTime === undefined
    ) {
      setErrors(nextErrors)
      if (nextErrors.customerName) {
        customerNameRef.current?.focus()
      } else if (nextErrors.items) {
        itemsRef.current?.focus()
      } else if (nextErrors.estimatedPrepTime) {
        prepTimeRef.current?.focus()
      }
      return
    }

    setErrors({})
    setConfirmation(null)

    createOrderMutation.mutate(
      {
        customerName: customerName.trim(),
        items: items.trim(),
        estimatedPrepTimeMinutes: parsedPrepTime,
      },
      {
        onSuccess: (created) => {
          setCustomerName('')
          setItems('')
          setEstimatedPrepTime('')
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
    ? createOrderMutation.error instanceof ApiError
      ? createOrderMutation.error.message
      : 'Unable to reach the order service. Check that the backend is running and try again.'
    : null

  const fieldClass = (hasError: boolean) =>
    `w-full rounded-md border bg-[var(--bg-panel)] px-3 py-2 text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/70 transition-colors sm:text-sm ${
      hasError
        ? 'border-[var(--status-cancel-border)]'
        : 'border-[var(--border-hairline)] hover:border-[var(--ink-muted)]/50'
    }`

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-labelledby="pos-entry-heading"
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={customerNameId}
          className="text-xs font-medium text-[var(--ink-primary)]"
        >
          Customer Name{' '}
          <span aria-hidden="true" className="text-[var(--status-cancel-ink)]">
            *
          </span>
        </label>
        <input
          ref={customerNameRef}
          id={customerNameId}
          name="customerName"
          type="text"
          required
          autoComplete="off"
          enterKeyHint="next"
          placeholder="Alex"
          value={customerName}
          onChange={(e) =>
            updateField(setCustomerName, 'customerName', e.target.value)
          }
          aria-invalid={Boolean(errors.customerName)}
          aria-describedby={
            errors.customerName ? `${customerNameId}-error` : undefined
          }
          className={fieldClass(Boolean(errors.customerName))}
        />
        {errors.customerName ? (
          <p
            id={`${customerNameId}-error`}
            className="text-xs text-[var(--status-cancel-ink)]"
          >
            {errors.customerName}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={itemsId}
          className="text-xs font-medium text-[var(--ink-primary)]"
        >
          Items{' '}
          <span aria-hidden="true" className="text-[var(--status-cancel-ink)]">
            *
          </span>
        </label>
        <textarea
          ref={itemsRef}
          id={itemsId}
          name="items"
          rows={3}
          required
          placeholder="1x Iced Latte, 1x Croissant"
          value={items}
          onChange={(e) => updateField(setItems, 'items', e.target.value)}
          aria-invalid={Boolean(errors.items)}
          aria-describedby={errors.items ? `${itemsId}-error` : undefined}
          className={fieldClass(Boolean(errors.items))}
        />
        {errors.items ? (
          <p
            id={`${itemsId}-error`}
            className="text-xs text-[var(--status-cancel-ink)]"
          >
            {errors.items}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={prepTimeId}
          className="text-xs font-medium text-[var(--ink-primary)]"
        >
          Estimated Prep Time (minutes){' '}
          <span aria-hidden="true" className="text-[var(--status-cancel-ink)]">
            *
          </span>
        </label>
        <input
          ref={prepTimeRef}
          id={prepTimeId}
          name="estimatedPrepTimeMinutes"
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          enterKeyHint="done"
          required
          placeholder="4"
          value={estimatedPrepTime}
          onChange={(e) =>
            updateField(
              setEstimatedPrepTime,
              'estimatedPrepTime',
              e.target.value,
            )
          }
          aria-invalid={Boolean(errors.estimatedPrepTime)}
          aria-describedby={
            errors.estimatedPrepTime ? `${prepTimeId}-error` : undefined
          }
          className={`${fieldClass(Boolean(errors.estimatedPrepTime))} font-mono tabular-nums`}
        />

        <div
          role="group"
          aria-label="Quick prep time presets"
          className="grid grid-cols-4 gap-1.5 pt-0.5"
        >
          {PREP_TIME_PRESETS.map((minutes) => {
            const isSelected = estimatedPrepTime.trim() === String(minutes)
            return (
              <button
                key={minutes}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  updateField(
                    setEstimatedPrepTime,
                    'estimatedPrepTime',
                    String(minutes),
                  )
                }
                className={`min-h-8 rounded border px-2 py-1 font-mono text-xs font-medium tabular-nums transition-colors ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)] hover:border-[var(--ink-muted)]/60'
                }`}
              >
                {minutes}m
              </button>
            )
          })}
        </div>

        {errors.estimatedPrepTime ? (
          <p
            id={`${prepTimeId}-error`}
            className="text-xs text-[var(--status-cancel-ink)]"
          >
            {errors.estimatedPrepTime}
          </p>
        ) : null}
      </div>

      {requestErrorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-[var(--status-cancel-border)] bg-[var(--status-cancel-bg)] px-3 py-2 text-xs text-[var(--status-cancel-ink)]"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{requestErrorMessage}</span>
        </div>
      ) : null}

      {confirmation ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2 rounded-md border border-[var(--status-completed-border)] bg-[var(--status-completed-bg)] px-3 py-2 text-xs text-[var(--status-completed-ink)]"
        >
          <CheckCircle2
            className="mt-0.5 size-3.5 shrink-0"
            aria-hidden="true"
          />
          <span>
            Order <span className="font-mono font-semibold">#{confirmation.id}</span>{' '}
            added for {confirmation.customerName}.
          </span>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={createOrderMutation.isPending}
        className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {createOrderMutation.isPending ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            <span>Submitting Order...</span>
          </>
        ) : (
          <span>Add to Queue</span>
        )}
      </button>
    </form>
  )
}
