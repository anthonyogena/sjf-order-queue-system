import { CheckCircle2, Clock, Flame, PlusSquare } from 'lucide-react'
import { PendingQueueCount, PendingQueueLane } from './components/PendingQueueLane'
import { PosOrderForm } from './components/PosOrderForm'

const METRIC_SLOTS = [
  { label: 'Pending', value: '—' },
  { label: 'In Progress', value: '—' },
  { label: 'Completed', value: '—' },
  { label: 'Avg Wait', value: '0m 0s' },
  { label: 'Avg Turnaround', value: '0m 0s' },
] as const

const ORDER_LANES = [
  {
    id: 'lane-pending',
    title: 'Pending Queue',
    subtitle: 'Sorted by SJF + aging priority',
    emptyText: 'Pending orders sorted by priority will appear here.',
    icon: Clock,
    dotColor: 'var(--status-pending-ink)',
    badgeBg: 'var(--status-pending-bg)',
    badgeInk: 'var(--status-pending-ink)',
  },
  {
    id: 'lane-in-progress',
    title: 'In Progress',
    subtitle: 'Active kitchen prep tickets',
    emptyText: 'Orders currently in preparation will appear here.',
    icon: Flame,
    dotColor: 'var(--status-in-progress-ink)',
    badgeBg: 'var(--status-in-progress-bg)',
    badgeInk: 'var(--status-in-progress-ink)',
  },
  {
    id: 'lane-completed',
    title: 'Completed',
    subtitle: 'Finished & served orders',
    emptyText: 'Completed orders will appear here.',
    icon: CheckCircle2,
    dotColor: 'var(--status-completed-ink)',
    badgeBg: 'var(--status-completed-bg)',
    badgeInk: 'var(--status-completed-ink)',
  },
] as const

export function App() {
  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-panel)]">
        <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-3">
              <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
                SJF Kitchen Queue
              </h1>
              <span className="inline-flex items-center rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs text-[var(--ink-muted)]">
                0.5 pts/min aging
              </span>
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              Shortest Job First Dispatch
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-4 sm:grid-cols-3 lg:grid-cols-5">
            {METRIC_SLOTS.map((metric) => (
              <div
                key={metric.label}
                className="flex flex-col gap-1 border-l-2 border-[var(--border-hairline)] pl-3"
              >
                <span className="text-xs font-medium text-[var(--ink-muted)]">
                  {metric.label}
                </span>
                <span className="font-mono text-lg font-semibold tabular-nums text-[var(--ink-primary)]">
                  {metric.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </header>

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
              const Icon = lane.icon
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
                      {lane.id === 'lane-pending' ? <PendingQueueCount /> : 0}
                    </span>
                  </div>

                  <div className="flex-1 p-4">
                    {lane.id === 'lane-pending' ? (
                      <PendingQueueLane />
                    ) : (
                      <div className="rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-10 text-center text-xs text-[var(--ink-muted)]">
                        {lane.emptyText}
                      </div>
                    )}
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
