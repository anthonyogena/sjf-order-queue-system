import { CheckCircle2, Clock, Cpu, Maximize2 } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { getApiErrorMessage } from '../api/orders'
import {
  useArchivedOrders,
  useOrdersByStatus,
  usePendingQueue,
} from '../hooks/useOrders'
import { CompletedCount, CompletedLane } from './CompletedLane'
import { ErrorBanner } from './ErrorBanner'
import { InProgressCount, InProgressLane } from './InProgressLane'
import { MetricsHeader } from './MetricsHeader'
import { PendingQueueCount, PendingQueueLane } from './PendingQueueLane'
import { PickupArchiveModal } from './PickupArchiveModal'
import { WalkInJobDrawer } from './WalkInJobDrawer'

interface OperatorDashboardProps {
  staffId?: string
  onSignOut?: () => void
  onNavigateKiosk?: () => void
}

const JOB_LANES = [
  {
    id: 'lane-pending',
    title: 'Queued Jobs',
    subtitle: 'Pure SJF: shortest BT first; ties by arrival',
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
    title: 'Ready for Pickup',
    subtitle: 'Finished jobs awaiting counter pickup',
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

export function OperatorDashboard({
  staffId,
  onSignOut,
  onNavigateKiosk,
}: OperatorDashboardProps) {
  const archivedQuery = useArchivedOrders()
  const pendingQuery = usePendingQueue()
  const inProgressQuery = useOrdersByStatus('IN_PROGRESS')
  const completedQuery = useOrdersByStatus('COMPLETED')

  const [showWalkInDrawer, setShowWalkInDrawer] = useState(false)
  const [showArchiveModal, setShowArchiveModal] = useState(false)
  const [expandedLaneId, setExpandedLaneId] = useState<
    (typeof JOB_LANES)[number]['id'] | null
  >(null)

  const handleCloseExpand = useCallback(() => {
    setExpandedLaneId(null)
  }, [])

  const countByLaneId = useMemo(
    () => ({
      'lane-pending': pendingQuery.data?.length ?? 0,
      'lane-in-progress': inProgressQuery.data?.length ?? 0,
      'lane-completed': (completedQuery.data ?? []).filter(
        (o) => o.status === 'COMPLETED',
      ).length,
    }),
    [completedQuery.data, inProgressQuery.data, pendingQuery.data],
  )

  return (
    <main id="main-content">
      <MetricsHeader
        staffId={staffId}
        archiveCount={archivedQuery.data?.length ?? 0}
        onOpenWalkIn={() => setShowWalkInDrawer(true)}
        onOpenArchive={() => setShowArchiveModal(true)}
        onSignOut={onSignOut}
        onNavigateKiosk={onNavigateKiosk}
      />

      <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6">
        <OperatorOutageBanner />

        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-3">
          {JOB_LANES.map((lane) => {
            const { Icon, Count, Content } = {
              Icon: lane.icon,
              Count: lane.Count,
              Content: lane.Content,
            }
            const laneCount = countByLaneId[lane.id]
            return (
              <section
                key={lane.id}
                aria-labelledby={`${lane.id}-heading`}
                className="flex min-h-[460px] min-w-0 flex-col overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)]"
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
                    <p className="mt-0.5 truncate text-xs">{lane.subtitle}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {laneCount > 2 ? (
                      <button
                        type="button"
                        onClick={() => setExpandedLaneId(lane.id)}
                        aria-label={`Expand ${lane.title}`}
                        className="inline-flex items-center gap-1 rounded border bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] font-medium transition-colors hover:bg-[var(--bg-selected)]"
                        style={{
                          borderColor: lane.badgeBorder,
                          color: lane.headerInk,
                        }}
                      >
                        <Maximize2 className="size-3 shrink-0" aria-hidden="true" />
                        <span>Expand</span>
                      </button>
                    ) : null}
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
                </div>

                <div className="flex flex-1 flex-col bg-[var(--bg-well)] p-3.5">
                  <Content
                    isExpanded={expandedLaneId === lane.id}
                    onCloseExpand={handleCloseExpand}
                  />
                </div>
              </section>
            )
          })}
        </div>
      </div>

      {showWalkInDrawer ? (
        <WalkInJobDrawer onClose={() => setShowWalkInDrawer(false)} />
      ) : null}

      {showArchiveModal ? (
        <PickupArchiveModal onClose={() => setShowArchiveModal(false)} />
      ) : null}
    </main>
  )
}
