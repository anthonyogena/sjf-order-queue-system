import { useCallback, useEffect, useState } from 'react'
import { HowItWorksPage } from './components/HowItWorksPage'
import { OperatorDashboard } from './components/OperatorDashboard'
import { StaffSignInPage } from './components/StaffSignInPage'
import { StationHeader } from './components/StationHeader'
import { StudentStation } from './components/StudentStation'
import type { StaffSession } from './types/order'
import {
  clearStaffSession,
  loadStaffSession,
  saveStaffSession,
  subscribeStaffAuthExpired,
} from './utils/auth'
import { resolveRoute, ROUTE_TITLES, type AppRoute } from './utils/routes'

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    resolveRoute(window.location.pathname),
  )
  const [staffSession, setStaffSession] = useState<StaffSession | null>(() =>
    loadStaffSession(),
  )
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<
    string | null
  >(null)

  useEffect(() => {
    document.title = ROUTE_TITLES[route]
    const normalized = window.location.pathname.replace(/\/+$/, '') || '/'
    if (normalized !== route) {
      window.history.replaceState(null, '', route)
    }
  }, [route])

  useEffect(() => {
    function handlePopState() {
      setRoute(resolveRoute(window.location.pathname))
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    return subscribeStaffAuthExpired(() => {
      setStaffSession(null)
      setSessionExpiredNotice(
        'Your staff session expired. Please sign in again.',
      )
      setRoute('/staff')
    })
  }, [])

  const navigate = useCallback((nextRoute: AppRoute) => {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState(null, '', nextRoute)
    }
    setRoute(nextRoute)
  }, [])

  const handleAuthenticated = useCallback((session: StaffSession) => {
    saveStaffSession(session)
    setStaffSession(session)
    setSessionExpiredNotice(null)
  }, [])

  const handleSignOut = useCallback(() => {
    clearStaffSession()
    setStaffSession(null)
    setSessionExpiredNotice(null)
    if (route === '/staff') {
      navigate('/')
    }
  }, [navigate, route])

  const isUnlockedStaffConsole = route === '/staff' && staffSession !== null

  let content = <StudentStation />
  if (route === '/how-it-works') {
    content = <HowItWorksPage onBackToKiosk={() => navigate('/')} />
  } else if (route === '/staff') {
    content = staffSession ? (
      <OperatorDashboard
        staffId={staffSession.staffId}
        onSignOut={handleSignOut}
        onNavigateKiosk={() => navigate('/')}
      />
    ) : (
      <StaffSignInPage
        onAuthenticated={handleAuthenticated}
        onBackToKiosk={() => navigate('/')}
        sessionExpiredNotice={sessionExpiredNotice}
      />
    )
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <a
        href="#main-content"
        className="visually-hidden fixed top-2 left-2 z-50 rounded border border-[var(--accent-primary)] bg-[var(--bg-panel)] px-3 py-2 text-xs font-semibold text-[var(--accent-primary)]"
      >
        Skip to main content
      </a>

      {!isUnlockedStaffConsole ? (
        <StationHeader
          currentPath={route}
          onNavigate={navigate}
          staffSession={staffSession}
          onSignOut={handleSignOut}
        />
      ) : null}

      {content}
    </div>
  )
}

export default App
