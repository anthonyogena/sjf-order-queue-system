import { AlertCircle, RotateCw, X } from 'lucide-react'

export interface ErrorBannerProps {
  message: string
  onDismiss?: () => void
  onRetry?: () => void
  isRetrying?: boolean
}

export function ErrorBanner({
  message,
  onDismiss,
  onRetry,
  isRetrying = false,
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-md border border-[var(--status-cancel-border)] bg-[var(--status-cancel-bg)] px-3 py-2 text-xs text-[var(--status-cancel-ink)]"
    >
      <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="leading-relaxed break-words">{message}</p>
        {onRetry ? (
          <div>
            <button
              type="button"
              disabled={isRetrying}
              onClick={onRetry}
              className="inline-flex min-h-7 items-center gap-1.5 rounded border border-[var(--status-cancel-border)] bg-[var(--bg-panel)] px-2 py-1 text-xs font-medium text-[var(--status-cancel-ink)] transition-colors hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RotateCw
                className={`size-3 ${isRetrying ? 'motion-safe:animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isRetrying ? 'Retrying...' : 'Retry'}</span>
            </button>
          </div>
        ) : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error"
          className="-mt-0.5 -mr-1 inline-flex min-h-6 min-w-6 shrink-0 items-center justify-center rounded p-1 text-[var(--status-cancel-ink)] transition-colors hover:bg-black/5"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  )
}
