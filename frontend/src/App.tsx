import { useCallback, useEffect, useState } from 'react'
import { OperatorDashboard } from './components/OperatorDashboard'
import { StationHeader, type AppRoute } from './components/StationHeader'
import { StudentStation } from './components/StudentStation'

function resolveRoute(pathname: string): AppRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  return normalized === '/operator' ? '/operator' : '/'
}

const ROUTE_TITLES: Record<AppRoute, string> = {
  '/': 'Student Station | Campus Print, 3D & CNC Lab',
  '/operator': 'Technician Dashboard | Campus Print, 3D & CNC Lab',
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    resolveRoute(window.location.pathname),
  )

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

  const navigate = useCallback((nextRoute: AppRoute) => {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState(null, '', nextRoute)
    }
    setRoute(nextRoute)
  }, [])

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <a
        href="#main-content"
        className="visually-hidden fixed top-2 left-2 z-50 rounded border border-[var(--accent-primary)] bg-[var(--bg-panel)] px-3 py-2 text-xs font-semibold text-[var(--accent-primary)]"
      >
        Skip to main content
      </a>

      <StationHeader currentPath={route} onNavigate={navigate} />

      {route === '/operator' ? <OperatorDashboard /> : <StudentStation />}
    </div>
  )
}

export default App
