import type { StaffSession } from '../types/order'

const STAFF_SESSION_STORAGE_KEY = 'printforge-staff-session-v1'

type AuthExpiredListener = () => void
const authExpiredListeners = new Set<AuthExpiredListener>()

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function loadStaffSession(): StaffSession | null {
  try {
    const raw = window.sessionStorage.getItem(STAFF_SESSION_STORAGE_KEY)
    if (!raw) {
      return null
    }
    const parsed: unknown = JSON.parse(raw)
    if (
      !isRecord(parsed) ||
      typeof parsed.token !== 'string' ||
      typeof parsed.staffId !== 'string' ||
      typeof parsed.role !== 'string' ||
      parsed.token.trim().length === 0 ||
      parsed.staffId.trim().length === 0
    ) {
      return null
    }
    return {
      token: parsed.token,
      staffId: parsed.staffId,
      role: parsed.role,
    }
  } catch {
    return null
  }
}

export function saveStaffSession(session: StaffSession): void {
  try {
    window.sessionStorage.setItem(
      STAFF_SESSION_STORAGE_KEY,
      JSON.stringify(session),
    )
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

export function clearStaffSession(): void {
  try {
    window.sessionStorage.removeItem(STAFF_SESSION_STORAGE_KEY)
  } catch {
    // Ignore storage errors.
  }
}

export function getStaffToken(): string | null {
  return loadStaffSession()?.token ?? null
}

export function subscribeStaffAuthExpired(
  listener: AuthExpiredListener,
): () => void {
  authExpiredListeners.add(listener)
  return () => {
    authExpiredListeners.delete(listener)
  }
}

export function notifyStaffAuthExpired(): void {
  clearStaffSession()
  for (const listener of authExpiredListeners) {
    listener()
  }
}
