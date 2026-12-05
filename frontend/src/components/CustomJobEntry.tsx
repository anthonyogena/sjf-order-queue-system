import { AlertCircle, FilePlus2 } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import {
  CATEGORY_GUIDANCE,
  JOB_CATEGORIES,
  MAX_BATCH_BURST_MINUTES,
  type JobCategory,
} from '../data/labPresets'

export interface CustomDraftSnapshot {
  filename: string
  category: JobCategory
  durationText: string
}

interface CustomJobEntryProps {
  totalDurationMinutes: number
  draft: CustomDraftSnapshot
  onDraftChange: (next: CustomDraftSnapshot) => void
  onAddCustomJob: (item: {
    name: string
    category: JobCategory
    burstMinutes: number
  }) => void
}

interface CustomErrors {
  filename?: string
  duration?: string
}

export function CustomJobEntry({
  totalDurationMinutes,
  draft,
  onDraftChange,
  onAddCustomJob,
}: CustomJobEntryProps) {
  const baseId = useId()
  const filenameId = `${baseId}-filename`
  const categoryId = `${baseId}-category`
  const durationId = `${baseId}-duration`
  const fileHelpId = `${baseId}-file-help`
  const categoryHelpId = `${baseId}-category-help`
  const durationHelpId = `${baseId}-duration-help`

  const filenameRef = useRef<HTMLInputElement>(null)
  const durationRef = useRef<HTMLInputElement>(null)

  const [errors, setErrors] = useState<CustomErrors>({})

  const remainingMinutes = Math.max(
    0,
    MAX_BATCH_BURST_MINUTES - totalDurationMinutes,
  )
  const guidance = CATEGORY_GUIDANCE[draft.category]

  function clearError(field: keyof CustomErrors) {
    setErrors((prev) => {
      if (!prev[field]) {
        return prev
      }
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedName = draft.filename.trim()
    const trimmedDuration = draft.durationText.trim()
    const parsedDuration = Number(trimmedDuration)
    const nextErrors: CustomErrors = {}

    if (trimmedName.length === 0) {
      nextErrors.filename = `Enter a filename or job label (e.g., ${guidance.placeholderFile}).`
    }

    if (!/^\d+$/.test(trimmedDuration) || parsedDuration < 1) {
      nextErrors.duration = 'Enter a whole number of minutes (at least 1).'
    } else if (parsedDuration > MAX_BATCH_BURST_MINUTES) {
      nextErrors.duration = `Single job duration cannot exceed ${MAX_BATCH_BURST_MINUTES} minutes.`
    } else if (totalDurationMinutes + parsedDuration > MAX_BATCH_BURST_MINUTES) {
      nextErrors.duration = `Exceeds the ${MAX_BATCH_BURST_MINUTES}-minute batch cap (${remainingMinutes} min remaining).`
    }

    if (nextErrors.filename || nextErrors.duration) {
      setErrors(nextErrors)
      if (nextErrors.filename) {
        filenameRef.current?.focus()
      } else if (nextErrors.duration) {
        durationRef.current?.focus()
      }
      return
    }

    onAddCustomJob({
      name: trimmedName,
      category: draft.category,
      burstMinutes: parsedDuration,
    })

    onDraftChange({
      filename: '',
      category: draft.category,
      durationText: '',
    })
    setErrors({})
  }

  const inputClass = (hasError: boolean) =>
    `h-11 w-full rounded-md border bg-[var(--bg-panel)] px-3 py-2 text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors sm:text-sm ${
      hasError
        ? 'border-[var(--border-error-strong)]'
        : 'border-[var(--border-control)] hover:border-[var(--border-control-hover)]'
    }`

  return (
    <section
      aria-labelledby="custom-job-heading"
      className="min-w-0 overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-well)] px-3.5 py-2">
        <div className="flex items-center gap-2">
          <FilePlus2
            className="size-4 text-[var(--accent-primary)]"
            aria-hidden="true"
          />
          <h2
            id="custom-job-heading"
            className="text-sm font-semibold tracking-tight text-[var(--ink-primary)] sm:text-base"
          >
            Custom File or Machine Job
          </h2>
        </div>
        <span className="text-xs text-[var(--ink-muted)]">
          Accepted: {guidance.acceptedFiles}
        </span>
      </div>

      <div className="px-3.5 py-3">
        {remainingMinutes === 0 ? (
          <div
            role="status"
            className="mb-2.5 flex items-start gap-2 rounded-md border border-[var(--status-pending-border)] bg-[var(--status-pending-bg)] px-3 py-2 text-xs text-[var(--status-pending-ink)]"
          >
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>
              Batch is at the {MAX_BATCH_BURST_MINUTES}-minute limit. Remove an
              item from the batch summary to add another custom file.
            </span>
          </div>
        ) : null}

        <form
          noValidate
          onSubmit={handleSubmit}
          aria-labelledby="custom-job-heading"
          className="grid grid-cols-1 gap-x-3 gap-y-2.5 md:grid-cols-2 xl:grid-cols-[minmax(0,1.15fr)_175px_190px_auto] xl:grid-rows-[auto_auto_auto]"
        >
          <div className="flex min-w-0 flex-col gap-1 md:col-span-2 xl:col-span-1 xl:row-span-3 xl:grid xl:grid-rows-subgrid xl:gap-y-1">
            <label
              htmlFor={filenameId}
              className="text-xs font-medium text-[var(--ink-primary)]"
            >
              Filename or Job Name{' '}
              <span
                aria-hidden="true"
                className="text-[var(--status-cancel-ink)]"
              >
                *
              </span>
            </label>
            <input
              ref={filenameRef}
              id={filenameId}
              name="customFilename"
              type="text"
              required
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              placeholder={guidance.placeholderFile}
              value={draft.filename}
              onChange={(e) => {
                onDraftChange({ ...draft, filename: e.target.value })
                clearError('filename')
              }}
              aria-invalid={Boolean(errors.filename)}
              aria-describedby={
                errors.filename ? `${fileHelpId} ${filenameId}-error` : fileHelpId
              }
              className={inputClass(Boolean(errors.filename))}
            />
            <div className="min-w-0 space-y-0.5">
              <p
                id={fileHelpId}
                className="text-[11px] leading-snug text-[var(--ink-muted)]"
              >
                Supported: {guidance.acceptedFiles}
              </p>
              {errors.filename ? (
                <p
                  id={`${filenameId}-error`}
                  className="text-xs text-[var(--status-cancel-ink)] wrap-anywhere"
                >
                  {errors.filename}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-1 xl:row-span-3 xl:grid xl:grid-rows-subgrid xl:gap-y-1">
            <label
              htmlFor={categoryId}
              className="text-xs font-medium whitespace-nowrap text-[var(--ink-primary)]"
            >
              Machine / Category
            </label>
            <select
              id={categoryId}
              name="customCategory"
              value={draft.category}
              aria-describedby={categoryHelpId}
              onChange={(e) =>
                onDraftChange({ ...draft, category: e.target.value as JobCategory })
              }
              className={inputClass(false)}
            >
              {JOB_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <p
              id={categoryHelpId}
              className="text-[11px] leading-snug text-[var(--ink-muted)]"
            >
              Assigns equipment queue bay
            </p>
          </div>

          <div className="flex min-w-0 flex-col gap-1 xl:row-span-3 xl:grid xl:grid-rows-subgrid xl:gap-y-1">
            <label
              htmlFor={durationId}
              className="text-xs font-medium whitespace-nowrap text-[var(--ink-primary)]"
            >
              Est. Duration (min){' '}
              <span
                aria-hidden="true"
                className="text-[var(--status-cancel-ink)]"
              >
                *
              </span>
            </label>
            <input
              ref={durationRef}
              id={durationId}
              name="customDurationMinutes"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              enterKeyHint="done"
              required
              placeholder={String(guidance.suggestedMinutes)}
              value={draft.durationText}
              onChange={(e) => {
                onDraftChange({ ...draft, durationText: e.target.value })
                clearError('duration')
              }}
              aria-invalid={Boolean(errors.duration)}
              aria-describedby={
                errors.duration
                  ? `${durationHelpId} ${durationId}-error`
                  : durationHelpId
              }
              className={`${inputClass(Boolean(errors.duration))} font-mono tabular-nums`}
            />
            <div className="min-w-0 space-y-1">
              <div
                id={durationHelpId}
                className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-snug text-[var(--ink-muted)]"
              >
                <span>{guidance.durationGuide}</span>
                <button
                  type="button"
                  onClick={() => {
                    onDraftChange({
                      ...draft,
                      durationText: String(guidance.suggestedMinutes),
                    })
                    clearError('duration')
                  }}
                  className="touch-target inline-flex items-center rounded border border-[var(--border-control)] bg-[var(--bg-panel)] px-2 font-mono text-[11px] font-medium text-[var(--ink-primary)] hover:border-[var(--accent-primary)] hover:bg-[var(--bg-selected)] hover:text-[var(--accent-primary)] [@media(pointer:fine)_and_(min-width:768px)]:min-h-6 [@media(pointer:fine)_and_(min-width:768px)]:px-1.5"
                >
                  Use {guidance.suggestedMinutes}m
                </button>
              </div>
              {errors.duration ? (
                <p
                  id={`${durationId}-error`}
                  className="text-xs text-[var(--status-cancel-ink)] wrap-anywhere"
                >
                  {errors.duration}
                </p>
              ) : null}
            </div>
          </div>

          <div className="md:col-span-2 xl:col-span-1 xl:col-start-4 xl:row-start-2">
            <button
              type="submit"
              disabled={remainingMinutes === 0}
              className="inline-flex h-11 w-full items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-panel)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] whitespace-nowrap transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-selected)] hover:text-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-50 xl:w-auto"
            >
              Add Custom Job
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}
