import { CheckCircle2, Clock, Flame, PlusSquare } from 'lucide-react'
import { CompletedCount, CompletedLane } from './components/CompletedLane'
import { InProgressCount, InProgressLane } from './components/InProgressLane'
import { MetricsHeader } from './components/MetricsHeader'
import { PendingQueueCount, PendingQueueLane } from './components/PendingQueueLane'
import { PosOrderForm } from './components/PosOrderForm'

const ORDER_LANES = [
  {
    id: 'lane-pending',
    title: 'Pending Queue',
    subtitle: 'Sorted by SJF + aging priority',
    icon: Clock,
    dotColor: 'var(--status-pending-ink)',
    badgeBg: 'var(--status-pending-bg)',
    badgeInk: 'var(--status-pending-ink)',
    Count: PendingQueueCount,
    Content: PendingQueueLane,
  },
  {
    id: 'lane-in-progress',
    title: 'In Progress',
    subtitle: 'Active kitchen prep tickets',
    icon: Flame,
    dotColor: 'var(--status-in-progress-ink)',
    badgeBg: 'var(--status-in-progress-bg)',
    badgeInk: 'var(--status-in-progress-ink)',
    Count: InProgressCount,
    Content: InProgressLane,
  },
  {
    id: 'lane-completed',
    title: 'Completed',
    subtitle: 'Finished & served orders',
    icon: CheckCircle2,
    dotColor: 'var(--status-completed-ink)',
    badgeBg: 'var(--status-completed-bg)',
    badgeInk: 'var(--status-completed-ink)',
    Count: CompletedCount,
    Content: CompletedLane,
  },
] as const

export function App() {
  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <MetricsHeader />

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
          <aside
            aria-labelledby="pos-entry-heading"
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] lg:self-start"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
              <div className="flex items-center gap-2">
                <PlusSquare
                  className="size-4 text-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                <h2
                  id="pos-entry-heading"
                  className="text-sm font-semibold tracking-tight"
                >
                  POS Order Entry
                </h2>
              </div>
            </div>

            <div className="p-4">
              <PosOrderForm />
            </div>
          </aside>

          <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-3">
            {ORDER_LANES.map((lane) => {
              const { Icon, Count, Content } = {
                Icon: lane.icon,
                Count: lane.Count,
                Content: lane.Content,
              }
              return (
                <section
                  key={lane.id}
                  aria-labelledby={`${lane.id}-heading`}
                  className="flex min-w-0 flex-col rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)]"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Icon
                          className="size-4 shrink-0"
                          style={{ color: lane.dotColor }}
                          aria-hidden="true"
                        />
                        <h2
                          id={`${lane.id}-heading`}
                          className="truncate text-sm font-semibold tracking-tight"
                        >
                          {lane.title}
                        </h2>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                        {lane.subtitle}
                      </p>
                    </div>
                    <span
                      className="shrink-0 rounded px-2 py-0.5 font-mono text-xs font-medium tabular-nums"
                      style={{
                        backgroundColor: lane.badgeBg,
                        color: lane.badgeInk,
                      }}
                    >
                      <Count />
                    </span>
                  </div>

                  <div className="flex-1 p-4">
                    <Content />
                  </div>
                </section>
              )
            })}
          </div>
        </div>
      </main>
    </div>
  )
}

export default App
