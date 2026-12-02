import { useQueryClient } from '@tanstack/react-query'
import { RotateCw } from 'lucide-react'
import { useCallback, useState } from 'react'
import { getApiErrorMessage } from '../api/orders'
import { orderKeys, useQueueMetrics } from '../hooks/useOrders'
import type { QueueMetrics } from '../types/order'
import { formatDuration } from '../utils/formatters'

type SyncState = 'live' | 'syncing' | 'offline'

const KPI_ITEMS: ReadonlyArray<{
  label: string
  formatValue: (metrics: QueueMetrics) => string | number
}> = [
  { label: 'Pending', formatValue: (m) => m.pendingCount },
  { label: 'In Progress', formatValue: (m) => m.inProgressCount },
  { label: 'Completed', formatValue: (m) => m.completedCount },
  {
    label: 'Avg Wait',
    formatValue: (m) => formatDuration(m.averageWaitTimeSeconds),
  },
  {
    label: 'Turnaround',
    formatValue: (m) => formatDuration(m.averageTurnaroundTimeSeconds),
  },
]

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

export function MetricsHeader() {
  const queryClient = useQueryClient()
  const [isManualRefreshing, setIsManualRefreshing] = useState(false)
  const { data, error, isPending, isError, isFetching } = useQueueMetrics()

  const syncState: SyncState = isError
    ? 'offline'
    : isPending
      ? 'syncing'
      : 'live'
  const statusConfig = SYNC_STATUS_CONFIG[syncState]
  const errorMessage = isError ? getApiErrorMessage(error) : undefined
  const accessibleStatusText = isError
    ? `Backend offline: ${errorMessage}`
    : isPending
      ? 'Syncing queue metrics'
      : 'Live sync active'

  const isSpinning = isManualRefreshing || isFetching

  const handleRefresh = useCallback(async () => {
    setIsManualRefreshing(true)
    try {
      await queryClient.invalidateQueries({ queryKey: orderKeys.all })
    } finally {
      setIsManualRefreshing(false)
    }
  }, [queryClient])

  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border-hairline)] bg-[var(--bg-panel)]">
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-[var(--border-hairline)] pb-3 sm:pb-4">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
              SJF Kitchen Queue
            </h1>
            <span className="inline-flex items-center rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs text-[var(--ink-muted)]">
              0.5 pts/min aging
            </span>
          </div>

          <div className="flex items-center gap-2">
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

            <button
              type="button"
              onClick={() => {
                void handleRefresh()
              }}
              disabled={isManualRefreshing}
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-8 sm:min-w-0 sm:px-2.5 sm:py-1"
            >
              <span
                className={`inline-flex shrink-0 ${isSpinning ? 'motion-safe:animate-spin' : ''}`}
                aria-hidden="true"
              >
                <RotateCw className="size-3.5" />
              </span>
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-x-3 gap-y-2.5 pt-3 md:grid-cols-5 md:pt-4">
          {KPI_ITEMS.map((metric) => (
            <div
              key={metric.label}
              className="flex min-w-0 flex-col gap-0.5 border-l-2 border-[var(--border-hairline)] pl-2.5 sm:gap-1 sm:pl-3"
            >
              <span className="truncate text-[11px] font-medium text-[var(--ink-muted)] sm:text-xs">
                {metric.label}
              </span>
              <span className="font-mono text-base font-semibold tabular-nums text-[var(--ink-primary)] sm:text-lg">
                {data ? metric.formatValue(data) : '--'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </header>
  )
}
