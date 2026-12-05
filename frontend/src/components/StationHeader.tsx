import { HelpCircle, LogOut, Printer, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import type { MouseEvent } from 'react'
import type { StaffSession } from '../types/order'
import type { AppRoute } from '../utils/routes'
import { PrintForgeBrand } from './PrintForgeBrand'

interface StationHeaderProps {
  currentPath: AppRoute
  onNavigate: (path: AppRoute) => void
  staffSession: StaffSession | null
  onSignOut: () => void
}

export function StationHeader({
  currentPath,
  onNavigate,
  staffSession,
  onSignOut,
}: StationHeaderProps) {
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
    <header className="border-b-2 border-[var(--brand-amber)] bg-[var(--bg-panel)] text-[var(--ink-primary)]">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, '/')}
          aria-label="PrintForge Print & Fabrication Order Desk"
          className="touch-target inline-flex min-w-0 items-center rounded py-1 no-underline transition-opacity hover:opacity-90"
        >
          <PrintForgeBrand variant="lockup" size="sm" />
        </a>

        <nav aria-label="Workspace" className="w-full sm:w-auto">
          <ul
            role="list"
            className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0"
          >
            {currentPath !== '/' ? (
              <li>
                <a
                  href="/"
                  onClick={(e) => handleLinkClick(e, '/')}
                  className="touch-target inline-flex items-center justify-center gap-1.5 rounded border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] no-underline transition-colors hover:border-[var(--border-control-hover)] hover:bg-[var(--bg-subtle)]"
                >
                  <Printer
                    className="size-3.5 shrink-0 text-[var(--brand-amber)]"
                    aria-hidden="true"
                  />
                  <span>Order Desk</span>
                </a>
              </li>
            ) : null}

            <li>
              <a
                href="/how-it-works"
                aria-current={currentPath === '/how-it-works' ? 'page' : undefined}
                onClick={(e) => handleLinkClick(e, '/how-it-works')}
                className={`touch-target inline-flex items-center justify-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium no-underline transition-colors ${
                  currentPath === '/how-it-works'
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-semibold text-white'
                    : 'border-[var(--border-control)] bg-[var(--bg-panel)] text-[var(--ink-primary)] hover:border-[var(--border-control-hover)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <HelpCircle
                  className={`size-3.5 shrink-0 ${
                    currentPath === '/how-it-works'
                      ? 'text-[var(--mark-gold)]'
                      : 'text-[var(--brand-amber)]'
                  }`}
                  aria-hidden="true"
                />
                <span>How Queue Order Works</span>
              </a>
            </li>

            {staffSession ? (
              <>
                <li>
                  <span className="inline-flex h-9 items-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] px-2.5 font-mono text-xs font-semibold text-[var(--ink-primary)]">
                    <ShieldCheck
                      className="size-3.5 shrink-0 text-[var(--status-completed-ink)]"
                      aria-hidden="true"
                    />
                    <span>{staffSession.staffId}</span>
                  </span>
                </li>

                <li>
                  <a
                    href="/staff"
                    aria-current={currentPath === '/staff' ? 'page' : undefined}
                    onClick={(e) => handleLinkClick(e, '/staff')}
                    className={`touch-target inline-flex items-center justify-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium no-underline transition-colors ${
                      currentPath === '/staff'
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-semibold text-white'
                        : 'border-[var(--border-control)] bg-[var(--bg-panel)] text-[var(--ink-primary)] hover:border-[var(--border-control-hover)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <SlidersHorizontal
                      className={`size-3.5 shrink-0 ${
                        currentPath === '/staff'
                          ? 'text-[var(--mark-gold)]'
                          : 'text-[var(--brand-amber)]'
                      }`}
                      aria-hidden="true"
                    />
                    <span>Staff Console</span>
                  </a>
                </li>

                <li>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="touch-target inline-flex items-center justify-center gap-1.5 rounded border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--status-cancel-border)] hover:bg-[var(--status-cancel-bg)] hover:text-[var(--status-cancel-ink)]"
                  >
                    <LogOut className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </li>
              </>
            ) : (
              <li>
                <a
                  href="/staff"
                  aria-current={currentPath === '/staff' ? 'page' : undefined}
                  onClick={(e) => handleLinkClick(e, '/staff')}
                  className={`touch-target inline-flex items-center justify-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium no-underline transition-colors ${
                    currentPath === '/staff'
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-semibold text-white'
                      : 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-semibold text-white hover:bg-[var(--accent-primary-hover)]'
                  }`}
                >
                  <ShieldCheck
                    className="size-3.5 shrink-0 text-[var(--mark-gold)]"
                    aria-hidden="true"
                  />
                  <span>Staff Sign In</span>
                </a>
              </li>
            )}
          </ul>
        </nav>
      </div>
    </header>
  )
}
