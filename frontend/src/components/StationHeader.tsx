import { Printer, SlidersHorizontal, Wrench } from 'lucide-react'
import type { MouseEvent } from 'react'
import { ServiceStatusBadge } from './ServiceStatusBadge'

export type AppRoute = '/' | '/operator'

interface StationHeaderProps {
  currentPath: AppRoute
  onNavigate: (path: AppRoute) => void
}

const NAV_ITEMS: ReadonlyArray<{
  path: AppRoute
  label: string
  Icon: typeof Printer
}> = [
  { path: '/', label: 'Student Station', Icon: Printer },
  { path: '/operator', label: 'Technician Dashboard', Icon: SlidersHorizontal },
]

export function StationHeader({ currentPath, onNavigate }: StationHeaderProps) {
  function handleLinkClick(
    event: MouseEvent<HTMLAnchorElement>,
    path: AppRoute,
  ) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }
    event.preventDefault()
    onNavigate(path)
  }

  return (
    <header className="shell-rail border-b border-[var(--border-shell)] bg-[var(--bg-shell)] text-[var(--ink-on-shell)]">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-4 py-2.5 sm:px-6 sm:py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="touch-target inline-flex items-center gap-2 rounded text-sm font-semibold tracking-tight text-[var(--ink-on-shell)] no-underline hover:opacity-90 sm:text-base"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <span className="inline-flex size-7 shrink-0 items-center justify-center rounded border border-[var(--border-shell)] bg-[var(--bg-shell-elevated)] text-[var(--mark-workshop)]">
              <Wrench className="size-3.5" aria-hidden="true" />
            </span>
            <span className="truncate">Campus Print, 3D &amp; CNC Lab</span>
          </a>

          <ServiceStatusBadge />
        </div>

        <nav aria-label="Workspace" className="w-full sm:w-auto">
          <ul role="list" className="m-0 flex list-none items-center gap-1.5 p-0">
            {NAV_ITEMS.map(({ path, label, Icon }) => {
              const isCurrent = currentPath === path
              return (
                <li key={path} className="flex-1 sm:flex-none">
                  <a
                    href={path}
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={(e) => handleLinkClick(e, path)}
                    className={`touch-target relative inline-flex w-full items-center justify-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium no-underline transition-colors sm:w-auto ${
                      isCurrent
                        ? 'border-[var(--bg-panel)] bg-[var(--bg-panel)] font-semibold text-[var(--ink-primary)]'
                        : 'border-[var(--border-shell)] bg-[var(--bg-shell-elevated)] text-[var(--ink-shell-muted)] hover:bg-[var(--bg-shell-hover)] hover:text-[var(--ink-on-shell)]'
                    }`}
                  >
                    <Icon
                      className={`size-3.5 shrink-0 ${
                        isCurrent
                          ? 'text-[var(--accent-primary)]'
                          : 'text-[var(--mark-workshop)]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{label}</span>
                  </a>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>
    </header>
  )
}
