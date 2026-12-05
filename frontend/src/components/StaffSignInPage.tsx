import { AlertCircle, ArrowLeft, KeyRound, Loader2, ShieldCheck } from 'lucide-react'
import { useId, useState } from 'react'
import { staffLogin } from '../api/auth'
import { getApiErrorMessage } from '../api/orders'
import type { StaffSession } from '../types/order'
import { PrintForgeBrand } from './PrintForgeBrand'

interface StaffSignInPageProps {
  onAuthenticated: (session: StaffSession) => void
  onBackToKiosk: () => void
  sessionExpiredNotice?: string | null
}

const DEMO_STAFF_ID = 'TECH-01'
const DEMO_PASSCODE = 'printforge-staff-2026'

export function StaffSignInPage({
  onAuthenticated,
  onBackToKiosk,
  sessionExpiredNotice = null,
}: StaffSignInPageProps) {
  const baseId = useId()
  const staffIdInputId = `${baseId}-staff-id`
  const passcodeInputId = `${baseId}-passcode`

  const [staffId, setStaffId] = useState('')
  const [passcode, setPasscode] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function handleFillDemo() {
    setStaffId(DEMO_STAFF_ID)
    setPasscode(DEMO_PASSCODE)
    setErrorMessage(null)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedStaffId = staffId.trim()
    if (trimmedStaffId.length === 0 || passcode.trim().length === 0) {
      setErrorMessage('Enter both your Staff ID and Passcode to sign in.')
      return
    }

    setErrorMessage(null)
    setIsSubmitting(true)
    try {
      const session = await staffLogin({
        staffId: trimmedStaffId,
        passcode,
      })
      onAuthenticated(session)
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  const displayedError = errorMessage ?? sessionExpiredNotice

  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-[1440px] items-center justify-center px-4 py-8 sm:px-6"
    >
      <section
        aria-labelledby="staff-signin-heading"
        className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-6 shadow-sm"
      >
        <div className="flex flex-col items-start gap-3 border-b border-[var(--border-hairline)] pb-4">
          <PrintForgeBrand variant="lockup" size="md" />
          <div>
            <h1
              id="staff-signin-heading"
              className="text-lg font-bold tracking-tight text-[var(--ink-primary)]"
            >
              Staff Sign In
            </h1>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              Authenticate with your lab Staff ID and passcode to manage machine
              queues and download job files.
            </p>
          </div>
        </div>

        <form
          noValidate
          onSubmit={(e) => {
            void handleSubmit(e)
          }}
          className="mt-5 flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1">
            <label
              htmlFor={staffIdInputId}
              className="text-xs font-medium text-[var(--ink-primary)]"
            >
              Staff ID
            </label>
            <input
              id={staffIdInputId}
              name="staffId"
              type="text"
              autoComplete="username"
              placeholder="e.g., TECH-01"
              value={staffId}
              onChange={(e) => {
                setStaffId(e.target.value)
                setErrorMessage(null)
              }}
              className="h-11 w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-2 font-mono text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors hover:border-[var(--border-control-hover)]"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor={passcodeInputId}
              className="text-xs font-medium text-[var(--ink-primary)]"
            >
              Passcode
            </label>
            <input
              id={passcodeInputId}
              name="passcode"
              type="password"
              autoComplete="current-password"
              placeholder="Enter staff passcode"
              value={passcode}
              onChange={(e) => {
                setPasscode(e.target.value)
                setErrorMessage(null)
              }}
              className="h-11 w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors hover:border-[var(--border-control-hover)]"
            />
          </div>

          {displayedError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-[var(--border-error-strong)] bg-[var(--status-cancel-bg)] px-3 py-2 text-xs text-[var(--status-cancel-ink)]"
            >
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 wrap-anywhere">
                {displayedError}
              </span>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <span
                  className="inline-flex motion-safe:animate-spin"
                  aria-hidden="true"
                >
                  <Loader2 className="size-4" />
                </span>
                <span>Signing In...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="size-4" aria-hidden="true" />
                <span>Sign In to Staff Console</span>
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
            <button
              type="button"
              onClick={onBackToKiosk}
              className="touch-target inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Back to PrintForge Kiosk</span>
            </button>

            <button
              type="button"
              onClick={handleFillDemo}
              className="touch-target inline-flex items-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)] transition-colors hover:border-[var(--border-control)] hover:text-[var(--ink-primary)]"
            >
              <KeyRound className="size-3" aria-hidden="true" />
              <span>Demo Credentials</span>
            </button>
          </div>
        </form>
      </section>
    </main>
  )
}
