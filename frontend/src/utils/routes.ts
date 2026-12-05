export type AppRoute = '/' | '/how-it-works' | '/staff'

export function resolveRoute(pathname: string): AppRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  if (normalized === '/how-it-works') {
    return '/how-it-works'
  }
  if (normalized === '/staff' || normalized === '/operator') {
    return '/staff'
  }
  return '/'
}

export const ROUTE_TITLES: Record<AppRoute, string> = {
  '/': 'PrintForge — Print & Fabrication Order Desk',
  '/how-it-works': 'How Queue Order Works | PrintForge',
  '/staff': 'Staff Console | PrintForge',
}
