import { getApiErrorMessage } from '../api/orders'
import { useQueueMetrics } from '../hooks/useOrders'

type SyncState = 'live' | 'syncing' | 'offline'

const SYNC_STATUS_CONFIG: Record<
  SyncState,
  {
    label: string
    badgeClass: string
    dotClass: string
  }
> = {
  live: {
    label: 'Live',
    badgeClass:
      'border-[var(--status-completed-border)] bg-[var(--status-completed-bg)] text-[var(--status-completed-ink)]',
    dotClass: 'bg-[var(--status-completed-ink)]',
  },
  syncing: {
    label: 'Syncing',
    badgeClass:
      'border-[var(--status-in-progress-border)] bg-[var(--status-in-progress-bg)] text-[var(--status-in-progress-ink)]',
    dotClass: 'bg-[var(--status-in-progress-ink)] motion-safe:animate-pulse',
  },
  offline: {
    label: 'Offline',
    badgeClass:
      'border-[var(--status-cancel-border)] bg-[var(--status-cancel-bg)] text-[var(--status-cancel-ink)]',
    dotClass: 'bg-[var(--status-cancel-ink)]',
  },
}

export function ServiceStatusBadge() {
  const { error, isPending, isError } = useQueueMetrics()

  const syncState: SyncState = isError
    ? 'offline'
    : isPending
      ? 'syncing'
      : 'live'
  const statusConfig = SYNC_STATUS_CONFIG[syncState]
  const errorMessage = isError ? getApiErrorMessage(error) : undefined
  const accessibleStatusText = isError
    ? `Lab queue service offline: ${errorMessage}`
    : isPending
      ? 'Syncing lab queue service'
      : 'Lab queue service live'

  return (
    <div
      role="status"
      aria-live="polite"
      title={errorMessage}
      className={`inline-flex min-h-7 items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${statusConfig.badgeClass}`}
    >
      <span
        className={`size-1.5 shrink-0 rounded-full ${statusConfig.dotClass}`}
        aria-hidden="true"
      />
      <span aria-hidden="true">{statusConfig.label}</span>
      <span className="sr-only">{accessibleStatusText}</span>
    </div>
  )
}
