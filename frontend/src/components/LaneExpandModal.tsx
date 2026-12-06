import { X } from 'lucide-react'
import { useEffect, useId, type ReactNode } from 'react'

interface LaneExpandModalProps {
  title: string
  count: number
  onClose: () => void
  children: ReactNode
}

export function LaneExpandModal({
  title,
  count,
  onClose,
  children,
}: LaneExpandModalProps) {
  const headingId = useId()

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-well)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <h3
              id={headingId}
              className="text-base font-bold tracking-tight text-[var(--ink-primary)]"
            >
              {title} ({count})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close expanded ${title}`}
            className="touch-target inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pt-4 pb-6">{children}</div>

        <div className="flex items-center justify-end border-t border-[var(--border-hairline)] bg-[var(--bg-well)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="touch-target rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
