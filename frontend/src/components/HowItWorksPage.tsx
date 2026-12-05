import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Clock,
  Cpu,
  Layers,
} from 'lucide-react'

interface HowItWorksPageProps {
  onBackToKiosk: () => void
}

const CATEGORY_CARDS = [
  {
    name: 'Document Print',
    accent: 'var(--cat-doc-accent)',
    badgeBg: 'var(--cat-doc-bg)',
    badgeBorder: 'var(--cat-doc-border)',
    badgeInk: 'var(--cat-doc-ink)',
    extensions: '.pdf, .docx',
    burstRule: 'max(1, ceil((pages × copies) / (duplex ? 16 : 10))) min',
    priceRule: '₱3/page B&W · ₱10/page Color',
  },
  {
    name: 'Photo Batch',
    accent: 'var(--cat-photo-accent)',
    badgeBg: 'var(--cat-photo-bg)',
    badgeBorder: 'var(--cat-photo-border)',
    badgeInk: 'var(--cat-photo-ink)',
    extensions: '.png, .jpg, .jpeg',
    burstRule: 'max(1, ceil(qty × (A4 ? 1.5 : 0.75))) min',
    priceRule: '₱15 (4×6) · ₱25 (5×7) · ₱45 (A4)',
  },
  {
    name: '3D Print',
    accent: 'var(--cat-3d-accent)',
    badgeBg: 'var(--cat-3d-bg)',
    badgeBorder: 'var(--cat-3d-border)',
    badgeInk: 'var(--cat-3d-ink)',
    extensions: '.stl, .3mf, .obj',
    burstRule: 'max(5, ceil(grams × qualityFactor)) min',
    priceRule: '₱50 setup + ₱8–₱12/g filament',
  },
  {
    name: 'CNC Milling',
    accent: 'var(--cat-cnc-accent)',
    badgeBg: 'var(--cat-cnc-bg)',
    badgeBorder: 'var(--cat-cnc-border)',
    badgeInk: 'var(--cat-cnc-ink)',
    extensions: '.gcode, .dxf, .step',
    burstRule: '25–90 min by stock & 2D/3D pass',
    priceRule: '₱120–₱280 base × complexity',
  },
] as const

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Configure & Submit at Kiosk',
    detail:
      'Attach your file and specs to compute Burst Time (BT) and price (₱). Mixed categories split into independent machine tickets so short jobs never wait behind long fabrications.',
    Icon: Layers,
  },
  {
    step: '02',
    title: 'Pure SJF Queue Ordering',
    detail:
      'Pending tickets sort strictly by shortest Burst Time first. Equal durations break ties by earliest Arrival Time (FIFO), with zero dynamic aging.',
    Icon: Clock,
  },
  {
    step: '03',
    title: 'Non-Preemptive Machine Run',
    detail:
      'Once a technician starts the #1 Next job on a printer or CNC mill, it runs uninterrupted until completion.',
    Icon: Cpu,
  },
  {
    step: '04',
    title: 'Claim Stub & Counter Pickup',
    detail:
      'Present your PrintForge claim stub when your ticket moves to Ready for Pickup, settle the ₱ balance, and collect your output.',
    Icon: CheckCircle2,
  },
] as const

export function HowItWorksPage({ onBackToKiosk }: HowItWorksPageProps) {
  return (
    <main
      id="main-content"
      className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-5 sm:px-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--brand-amber)]">
            Scheduling &amp; Fabrication Guide
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
            How PrintForge Queue Order Works
          </h1>
        </div>

        <button
          type="button"
          onClick={onBackToKiosk}
          className="touch-target inline-flex items-center gap-2 rounded-md border border-[var(--border-control)] bg-[var(--bg-panel)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-subtle)]"
        >
          <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
          <span>Back to PrintForge Kiosk</span>
        </button>
      </div>

      <section aria-labelledby="sjf-flow-heading" className="space-y-3">
        <h2
          id="sjf-flow-heading"
          className="text-sm font-semibold uppercase tracking-wide text-[var(--ink-muted)]"
        >
          End-to-End Queue Lifecycle
        </h2>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map(({ step, title, detail, Icon }) => (
            <article
              key={step}
              className="flex flex-col gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--ink-primary)]">
                  STEP {step}
                </span>
                <Icon
                  className="size-4 text-[var(--brand-amber)]"
                  aria-hidden="true"
                />
              </div>
              <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                {title}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                {detail}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="burst-rates-heading" className="space-y-3">
        <h2
          id="burst-rates-heading"
          className="text-sm font-semibold uppercase tracking-wide text-[var(--ink-muted)]"
        >
          Burst Time &amp; Pricing Matrix by Machine Category
        </h2>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORY_CARDS.map((card) => (
            <article
              key={card.name}
              className="flex flex-col gap-2.5 rounded-lg border border-[var(--border-hairline)] border-l-4 bg-[var(--bg-panel)] p-4"
              style={{ borderLeftColor: card.accent }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: card.badgeBg,
                    borderColor: card.badgeBorder,
                    color: card.badgeInk,
                  }}
                >
                  {card.name}
                </span>
                <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                  {card.extensions}
                </span>
              </div>

              <div className="space-y-1 text-xs">
                <div>
                  <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Burst Time (BT)
                  </span>
                  <p className="font-mono text-xs font-medium text-[var(--ink-primary)]">
                    {card.burstRule}
                  </p>
                </div>
                <div className="border-t border-[var(--border-hairline)] pt-1.5">
                  <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Rate (₱)
                  </span>
                  <p className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
                    {card.priceRule}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="os-formulas-heading"
        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4"
      >
        <div className="flex items-center gap-2">
          <Calculator
            className="size-4 text-[var(--brand-amber)]"
            aria-hidden="true"
          />
          <h2
            id="os-formulas-heading"
            className="text-sm font-semibold text-[var(--ink-primary)]"
          >
            Operating Systems Scheduling Metrics
          </h2>
        </div>

        <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] p-3">
            <dt className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
              AT · Arrival Time
            </dt>
            <dd className="mt-1 text-xs text-[var(--ink-muted)]">
              Timestamp when the ticket enters <code className="font-mono">PENDING</code>.
            </dd>
          </div>
          <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] p-3">
            <dt className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
              BT · Burst Time
            </dt>
            <dd className="mt-1 text-xs text-[var(--ink-muted)]">
              Upfront estimated machine run duration in minutes.
            </dd>
          </div>
          <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] p-3">
            <dt className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
              WT · Waiting Time
            </dt>
            <dd className="mt-1 font-mono text-xs text-[var(--ink-muted)]">
              startedAt − createdAt
            </dd>
          </div>
          <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] p-3">
            <dt className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
              TAT · Turnaround Time
            </dt>
            <dd className="mt-1 font-mono text-xs text-[var(--ink-muted)]">
              completedAt − createdAt
            </dd>
          </div>
        </dl>
      </section>
    </main>
  )
}
