import { useQueryClient } from '@tanstack/react-query'
import { RotateCw } from 'lucide-react'
import { useCallback, useState } from 'react'
import { orderKeys, useQueueMetrics } from '../hooks/useOrders'
import type { QueueMetrics } from '../types/order'
import { formatMmSs } from '../utils/formatters'
import { ServiceStatusBadge } from './ServiceStatusBadge'

const KPI_ITEMS: ReadonlyArray<{
  label: string
  borderColor: string
  dotColor: string
  formatValue: (metrics: QueueMetrics) => string | number
}> = [
  {
    label: 'Pending',
    borderColor: 'var(--status-pending-border)',
    dotColor: 'var(--status-pending-ink)',
    formatValue: (m) => m.pendingCount,
  },
  {
    label: 'In Progress',
    borderColor: 'var(--status-in-progress-border)',
    dotColor: 'var(--status-in-progress-ink)',
    formatValue: (m) => m.inProgressCount,
  },
  {
    label: 'Completed',
    borderColor: 'var(--status-completed-border)',
    dotColor: 'var(--status-completed-ink)',
    formatValue: (m) => m.completedCount,
  },
  {
    label: 'Avg Wait',
    borderColor: 'var(--accent-primary)',
    dotColor: 'var(--accent-primary)',
    formatValue: (m) => formatMmSs(Math.round(m.averageWaitMinutes * 60)),
  },
  {
    label: 'Avg Turnaround',
    borderColor: 'var(--accent-copper)',
    dotColor: 'var(--accent-copper)',
    formatValue: (m) => formatMmSs(Math.round(m.averageTurnaroundMinutes * 60)),
  },
]

const syncedTimeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

export function MetricsHeader() {
  const queryClient = useQueryClient()
  const [isManualRefreshing, setIsManualRefreshing] = useState(false)
  const { data, dataUpdatedAt } = useQueueMetrics()

  const handleRefresh = useCallback(async () => {
    setIsManualRefreshing(true)
    try {
      await queryClient.invalidateQueries({ queryKey: orderKeys.all })
    } finally {
      setIsManualRefreshing(false)
    }
  }, [queryClient])

  const lastSyncedText =
    dataUpdatedAt > 0
      ? `Synced ${syncedTimeFormatter.format(new Date(dataUpdatedAt))}`
      : 'Waiting for sync'

  return (
    <section
      aria-label="Queue metrics"
      className="sticky top-0 z-20 border-b border-[var(--border-hairline)] bg-[var(--bg-panel)]"
    >
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6 sm:py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-[var(--border-hairline)] pb-2.5 sm:pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)] sm:text-xl">
              Lab Technician Dashboard
            </h1>
            <ServiceStatusBadge />
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden font-mono text-xs tabular-nums text-[var(--ink-muted)] sm:inline">
              {lastSyncedText}
            </span>
            <button
              type="button"
              onClick={() => {
                void handleRefresh()
              }}
              disabled={isManualRefreshing}
              className="touch-target inline-flex min-w-11 items-center justify-center gap-1.5 rounded border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-control-hover)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span
                className={`inline-flex shrink-0 ${isManualRefreshing ? 'motion-safe:animate-spin' : ''}`}
                aria-hidden="true"
              >
                <RotateCw className="size-3.5" />
              </span>
              <span>{isManualRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 pt-2.5 sm:grid-cols-3 md:pt-3 lg:grid-cols-5">
          {KPI_ITEMS.map((metric) => (
            <div
              key={metric.label}
              className="flex min-w-0 flex-col gap-0.5 border-l-2 pl-2.5 sm:gap-1 sm:pl-3"
              style={{ borderColor: metric.borderColor }}
            >
              <span className="inline-flex items-center gap-1.5 truncate text-[11px] font-medium text-[var(--ink-muted)] sm:text-xs">
                <span
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: metric.dotColor }}
                  aria-hidden="true"
                />
                <span className="truncate">{metric.label}</span>
              </span>
              <span className="font-mono text-base font-semibold tabular-nums text-[var(--ink-primary)] sm:text-lg">
                {data ? metric.formatValue(data) : '--'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
