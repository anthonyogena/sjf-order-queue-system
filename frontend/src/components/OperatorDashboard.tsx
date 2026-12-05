import { CheckCircle2, Clock, Cpu, PlusSquare } from 'lucide-react'
import { useCallback, useState } from 'react'
import { getApiErrorMessage } from '../api/orders'
import { useOrdersByStatus, usePendingQueue } from '../hooks/useOrders'
import { CompletedCount, CompletedLane } from './CompletedLane'
import { ErrorBanner } from './ErrorBanner'
import { InProgressCount, InProgressLane } from './InProgressLane'
import { MetricsHeader } from './MetricsHeader'
import { PendingQueueCount, PendingQueueLane } from './PendingQueueLane'
import { PosOrderForm } from './PosOrderForm'

const JOB_LANES = [
  {
    id: 'lane-pending',
    title: 'Queued Jobs',
    subtitle: 'Pure SJF: shortest est. duration first; ties by arrival',
    icon: Clock,
    headerBg: 'var(--status-pending-header)',
    headerInk: 'var(--status-pending-ink)',
    badgeBorder: 'var(--status-pending-border)',
    Count: PendingQueueCount,
    Content: PendingQueueLane,
  },
  {
    id: 'lane-in-progress',
    title: 'In Progress',
    subtitle: 'Active print, 3D & CNC machine runs',
    icon: Cpu,
    headerBg: 'var(--status-in-progress-header)',
    headerInk: 'var(--status-in-progress-ink)',
    badgeBorder: 'var(--status-in-progress-border)',
    Count: InProgressCount,
    Content: InProgressLane,
  },
  {
    id: 'lane-completed',
    title: 'Completed',
    subtitle: 'Finished jobs ready for pickup',
    icon: CheckCircle2,
    headerBg: 'var(--status-completed-header)',
    headerInk: 'var(--status-completed-ink)',
    badgeBorder: 'var(--status-completed-border)',
    Count: CompletedCount,
    Content: CompletedLane,
  },
] as const

function OperatorOutageBanner() {
  const pendingQuery = usePendingQueue()
  const inProgressQuery = useOrdersByStatus('IN_PROGRESS')
  const completedQuery = useOrdersByStatus('COMPLETED')

  const [dismissedAtSuccess, setDismissedAtSuccess] = useState<number | null>(
    null,
  )

  const hasError =
    pendingQuery.isError || inProgressQuery.isError || completedQuery.isError
  const firstError =
    pendingQuery.error ?? inProgressQuery.error ?? completedQuery.error ?? null
  const latestSuccessAt = Math.max(
    pendingQuery.dataUpdatedAt,
    inProgressQuery.dataUpdatedAt,
    completedQuery.dataUpdatedAt,
  )
  const isDismissed =
    dismissedAtSuccess !== null && dismissedAtSuccess === latestSuccessAt
  const isRetrying =
    pendingQuery.isFetching ||
    inProgressQuery.isFetching ||
    completedQuery.isFetching

  const handleRetryAll = useCallback(() => {
    setDismissedAtSuccess(null)
    void Promise.all([
      pendingQuery.refetch(),
      inProgressQuery.refetch(),
      completedQuery.refetch(),
    ])
  }, [completedQuery, inProgressQuery, pendingQuery])

  if (!hasError || !firstError || isDismissed) {
    return null
  }

  return (
    <div className="mb-3.5">
      <ErrorBanner
        message={getApiErrorMessage(firstError)}
        onRetry={handleRetryAll}
        isRetrying={isRetrying}
        onDismiss={() => setDismissedAtSuccess(latestSuccessAt)}
      />
    </div>
  )
}

export function OperatorDashboard() {
  return (
    <main id="main-content">
      <MetricsHeader />

      <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6">
        <OperatorOutageBanner />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
          <section
            aria-labelledby="manual-intake-heading"
            className="overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] lg:self-start"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-well)] px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <PlusSquare
                  className="size-4 text-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                <h2
                  id="manual-intake-heading"
                  className="text-sm font-semibold tracking-tight text-[var(--ink-primary)] sm:text-base"
                >
                  Manual Job Intake
                </h2>
              </div>
            </div>

            <div className="p-3.5">
              <PosOrderForm />
            </div>
          </section>

          <div className="grid min-w-0 grid-cols-1 gap-3.5 md:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            {JOB_LANES.map((lane) => {
              const { Icon, Count, Content } = {
                Icon: lane.icon,
                Count: lane.Count,
                Content: lane.Content,
              }
              return (
                <section
                  key={lane.id}
                  aria-labelledby={`${lane.id}-heading`}
                  className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)]"
                >
                  <div
                    className="flex items-start justify-between gap-2 border-b border-[var(--border-hairline)] px-3.5 py-2.5"
                    style={{
                      backgroundColor: lane.headerBg,
                      color: lane.headerInk,
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Icon className="size-4 shrink-0" aria-hidden="true" />
                        <h2
                          id={`${lane.id}-heading`}
                          className="truncate text-sm font-semibold tracking-tight sm:text-base"
                        >
                          {lane.title}
                        </h2>
                      </div>
                      <p className="mt-0.5 text-xs">{lane.subtitle}</p>
                    </div>
                    <span
                      className="shrink-0 rounded border bg-[var(--bg-panel)] px-2 py-0.5 font-mono text-xs font-semibold tabular-nums"
                      style={{
                        borderColor: lane.badgeBorder,
                        color: lane.headerInk,
                      }}
                    >
                      <Count />
                    </span>
                  </div>

                  <div className="flex-1 bg-[var(--bg-well)] p-3.5">
                    <Content />
                  </div>
                </section>
              )
            })}
          </div>
        </div>
      </div>
    </main>
  )
}
