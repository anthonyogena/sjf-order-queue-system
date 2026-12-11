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

interface CategoryGuideCard {
  name: string
  accent: string
  badgeBg: string
  badgeBorder: string
  badgeInk: string
  extensions: string
  turnaroundSummary: string
  rates: ReadonlyArray<{
    label: string
    value: string
    accentValue?: boolean
  }>
}

const CATEGORY_CARDS: readonly CategoryGuideCard[] = [
  {
    name: 'Document Print',
    accent: 'var(--cat-doc-accent)',
    badgeBg: 'var(--cat-doc-bg)',
    badgeBorder: 'var(--cat-doc-border)',
    badgeInk: 'var(--cat-doc-ink)',
    extensions: '.pdf, .docx',
    turnaroundSummary:
      'About 1 min per 10 single-sided pages, or 16 double-sided pages (minimum 1 min).',
    rates: [
      { label: 'Black & White', value: '₱3 / page' },
      { label: 'Colored', value: '₱10 / page' },
    ],
  },
  {
    name: 'Photo Batch',
    accent: 'var(--cat-photo-accent)',
    badgeBg: 'var(--cat-photo-bg)',
    badgeBorder: 'var(--cat-photo-border)',
    badgeInk: 'var(--cat-photo-ink)',
    extensions: '.png, .jpg, .jpeg',
    turnaroundSummary:
      'Around 1 min for standard ID & photo sheets; slightly longer for full A4 prints.',
    rates: [
      { label: '1×1 (8) · 2×2 (4) · Passport (4)', value: '₱20 / ₱25 / ₱30' },
      { label: '4×6 · 5×7 · Full A4', value: '₱15 / ₱25 / ₱45' },
    ],
  },
  {
    name: '3D Print',
    accent: 'var(--cat-3d-accent)',
    badgeBg: 'var(--cat-3d-bg)',
    badgeBorder: 'var(--cat-3d-border)',
    badgeInk: 'var(--cat-3d-ink)',
    extensions: '.stl, .3mf, .obj',
    turnaroundSummary:
      'Based on filament weight and layer quality (minimum 5 min; Draft runs faster).',
    rates: [
      { label: 'Machine Setup Fee', value: '₱50' },
      { label: 'PLA · PETG · ABS', value: '₱8 / ₱10 / ₱12 per g' },
    ],
  },
  {
    name: 'CNC Milling',
    accent: 'var(--cat-cnc-accent)',
    badgeBg: 'var(--cat-cnc-bg)',
    badgeBorder: 'var(--cat-cnc-border)',
    badgeInk: 'var(--cat-cnc-ink)',
    extensions: '.gcode, .dxf, .step',
    turnaroundSummary:
      '25–50 min for Acrylic or Plywood; 45–90 min for 6061 Aluminum (2D vs. 3D relief).',
    rates: [
      { label: 'Acrylic · Plywood', value: '₱120 / ₱150' },
      { label: '6061 Aluminum (1.5× 3D)', value: '₱280 base' },
    ],
  },
  {
    name: 'Custom Spec',
    accent: 'var(--brand-amber)',
    badgeBg: '#FEF3C7',
    badgeBorder: '#FCD34D',
    badgeInk: '#78350F',
    extensions: '.svg, .zip, .step',
    turnaroundSummary:
      'Estimated by lab staff after reviewing your uploaded files and dimensions.',
    rates: [
      {
        label: 'Hardbound / Multi-Part CAD',
        value: 'Custom Quote',
        accentValue: true,
      },
      { label: 'Quote Turnaround', value: 'Before start' },
    ],
  },
]

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Upload & Customize',
    detail:
      'Upload your file, pick your paper, photo, or material specs, and see your upfront ₱ total and machine time. Multiple items become separate tickets so quick prints never get stuck behind long fabrication runs.',
    Icon: Layers,
  },
  {
    step: '02',
    title: 'Quick Jobs Go First',
    detail:
      'Shorter print and photo jobs automatically move ahead in line so you never wait behind hour-long 3D or CNC builds. Jobs with the same run time are processed first-come, first-served.',
    Icon: Clock,
  },
  {
    step: '03',
    title: 'Dedicated Machine Run',
    detail:
      'Once a technician starts your #1 Next ticket, your job runs straight through from start to finish without interruption.',
    Icon: Cpu,
  },
  {
    step: '04',
    title: 'Pay & Pick Up at the Counter',
    detail:
      'When your ticket switches to Ready for Pickup on the Live Order Queue, bring your Ticket # or Guest Claim Code to the counter to settle your balance and claim your order.',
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
            CUSTOMER GUIDE
          </p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
            How to Order &amp; Pick Up at PrintForge
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[var(--ink-muted)] sm:text-sm">
            Upload your files, check upfront pricing and machine times, and
            track your order live until it is ready at the counter.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToKiosk}
          className="touch-target inline-flex items-center gap-2 rounded-md border border-[var(--border-control)] bg-[var(--bg-panel)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-subtle)]"
        >
          <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
          <span>Back to Order Desk</span>
        </button>
      </div>

      <section aria-labelledby="sjf-flow-heading" className="space-y-3">
        <h2
          id="sjf-flow-heading"
          className="text-sm font-semibold uppercase tracking-wide text-[var(--ink-muted)]"
        >
          HOW YOUR ORDER MOVES THROUGH THE SHOP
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
          SUPPORTED FILES, MACHINE TIMES &amp; PRICING
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CATEGORY_CARDS.map((card) => (
            <article
              key={card.name}
              className="flex h-full flex-col gap-3 rounded-lg border border-[var(--border-hairline)] border-l-4 bg-[var(--bg-panel)] p-4"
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

              <div className="min-h-[4.5rem] text-xs">
                <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                  Typical Machine Time
                </span>
                <p className="mt-1 leading-relaxed text-[var(--ink-primary)]">
                  {card.turnaroundSummary}
                </p>
              </div>

              <div className="mt-auto border-t border-[var(--border-hairline)] pt-2.5">
                <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                  Rates (₱)
                </span>
                <dl className="mt-1.5 space-y-1.5">
                  {card.rates.map((rate) => (
                    <div
                      key={rate.label}
                      className="flex items-baseline justify-between gap-2 text-xs"
                    >
                      <dt className="text-[var(--ink-muted)]">{rate.label}</dt>
                      <dd
                        className={`shrink-0 font-mono font-semibold tabular-nums ${
                          rate.accentValue
                            ? 'text-[var(--brand-amber)]'
                            : 'text-[var(--ink-primary)]'
                        }`}
                      >
                        {rate.value}
                      </dd>
                    </div>
                  ))}
                </dl>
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
            Reading Your Ticket Numbers
          </h2>
        </div>

        <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] p-3">
            <dt className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
              Submitted (AT)
            </dt>
            <dd className="mt-1 text-xs text-[var(--ink-muted)]">
              The exact time your order entered the shop queue.
            </dd>
          </div>
          <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] p-3">
            <dt className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
              Est. Time (BT)
            </dt>
            <dd className="mt-1 text-xs text-[var(--ink-muted)]">
              Estimated machine run time in minutes based on your specs.
            </dd>
          </div>
          <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] p-3">
            <dt className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
              Wait (WT)
            </dt>
            <dd className="mt-1 text-xs text-[var(--ink-muted)]">
              How long your ticket waited in line before a technician started it.
            </dd>
          </div>
          <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] p-3">
            <dt className="font-mono text-xs font-semibold text-[var(--ink-primary)]">
              Total Time (TAT)
            </dt>
            <dd className="mt-1 text-xs text-[var(--ink-muted)]">
              Total time from order submission until your job finished on the
              machine.
            </dd>
          </div>
        </dl>
      </section>
    </main>
  )
}
