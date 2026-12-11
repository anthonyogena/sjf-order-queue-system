import { useQueryClient } from '@tanstack/react-query'
import {
  Archive,
  LogOut,
  Plus,
  RotateCw,
  ShieldCheck,
} from 'lucide-react'
import { useCallback, useState } from 'react'
import { orderKeys, useQueueMetrics } from '../hooks/useOrders'
import type { QueueMetrics } from '../types/order'
import { formatDuration, formatPhp } from '../utils/formatters'
import { PrintForgeBrand } from './PrintForgeBrand'
import { ServiceStatusBadge } from './ServiceStatusBadge'
import { SjfGanttBar } from './SjfGanttBar'

interface MetricsHeaderProps {
  staffId?: string
  archiveCount?: number
  onOpenWalkIn?: () => void
  onOpenArchive?: () => void
  onSignOut?: () => void
  onNavigateKiosk?: () => void
}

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
    label: 'Ready for Pickup',
    borderColor: 'var(--status-completed-border)',
    dotColor: 'var(--status-completed-ink)',
    formatValue: (m) => m.completedCount,
  },
  {
    label: 'Avg Wait (WT)',
    borderColor: 'var(--accent-primary)',
    dotColor: 'var(--accent-primary)',
    formatValue: (m) =>
      formatDuration(
        Math.round(m.averageWaitingTimeSeconds ?? m.averageWaitMinutes * 60),
      ),
  },
  {
    label: 'Avg Turnaround (TAT)',
    borderColor: 'var(--accent-copper)',
    dotColor: 'var(--accent-copper)',
    formatValue: (m) =>
      formatDuration(
        Math.round(
          m.averageTurnaroundTimeSeconds ?? m.averageTurnaroundMinutes * 60,
        ),
      ),
  },
  {
    label: 'Collected Revenue (₱)',
    borderColor: 'var(--brand-amber)',
    dotColor: 'var(--brand-amber)',
    formatValue: (m) => formatPhp(m.collectedRevenuePhp ?? 0),
  },
]

const syncedTimeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

export function MetricsHeader({
  staffId,
  archiveCount = 0,
  onOpenWalkIn,
  onOpenArchive,
  onSignOut,
  onNavigateKiosk,
}: MetricsHeaderProps) {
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
      className="border-b-2 border-[var(--brand-amber)] bg-[var(--bg-panel)] md:sticky md:top-0 md:z-20"
    >
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-[var(--border-hairline)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {onNavigateKiosk ? (
              <a
                href="/"
                onClick={(e) => {
                  if (
                    e.defaultPrevented ||
                    e.button !== 0 ||
                    e.metaKey ||
                    e.ctrlKey ||
                    e.shiftKey ||
                    e.altKey
                  ) {
                    return
                  }
                  e.preventDefault()
                  onNavigateKiosk()
                }}
                aria-label="PrintForge Order Desk Home"
                className="inline-flex items-center rounded py-0.5 no-underline hover:opacity-90"
              >
                <PrintForgeBrand variant="lockup" size="sm" />
              </a>
            ) : null}

            <h1 className="rounded bg-[var(--bg-well)] px-2.5 py-1 text-sm font-bold tracking-tight text-[var(--ink-primary)] sm:text-base">
              PrintForge Staff Console
            </h1>

            <ServiceStatusBadge />

            {staffId ? (
              <span className="inline-flex h-7 items-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] px-2.5 font-mono text-xs font-semibold text-[var(--ink-primary)]">
                <ShieldCheck
                  className="size-3.5 shrink-0 text-[var(--status-completed-ink)]"
                  aria-hidden="true"
                />
                <span>{staffId}</span>
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden font-mono text-xs tabular-nums text-[var(--ink-muted)] xl:inline">
              {lastSyncedText}
            </span>

            {onOpenWalkIn ? (
              <button
                type="button"
                onClick={onOpenWalkIn}
                className="touch-target inline-flex items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
              >
                <Plus className="size-3.5 text-[var(--mark-gold)]" aria-hidden="true" />
                <span>Walk-In Job</span>
              </button>
            ) : null}

            {onOpenArchive ? (
              <button
                type="button"
                onClick={onOpenArchive}
                className="touch-target inline-flex items-center justify-center gap-1.5 rounded border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-control-hover)] hover:bg-[var(--bg-subtle)]"
              >
                <Archive className="size-3.5 text-[var(--brand-amber)]" aria-hidden="true" />
                <span>
                  Pickup Archive (
                  <span className="font-mono tabular-nums">{archiveCount}</span>
                  )
                </span>
              </button>
            ) : null}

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

            {onSignOut ? (
              <button
                type="button"
                onClick={onSignOut}
                className="touch-target inline-flex items-center justify-center gap-1.5 rounded border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--status-cancel-border)] hover:bg-[var(--status-cancel-bg)] hover:text-[var(--status-cancel-ink)]"
              >
                <LogOut className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 pt-2.5 sm:grid-cols-3 md:pt-3 lg:grid-cols-6">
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

        <SjfGanttBar />
      </div>
    </section>
  )
}
