const timestampFormatter = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds)) {
    return '0m 0s'
  }
  const totalSeconds = Math.max(0, Math.round(seconds))
  const minutes = Math.floor(totalSeconds / 60)
  const remainingSeconds = totalSeconds % 60
  return `${minutes}m ${remainingSeconds}s`
}

export function formatMmSs(seconds: number): string {
  if (!Number.isFinite(seconds)) {
    return '00:00'
  }
  const totalSeconds = Math.max(0, Math.round(seconds))
  const minutes = Math.floor(totalSeconds / 60)
  const remainingSeconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
}

export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) {
    return '—'
  }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  return timestampFormatter.format(date)
}

const phpFormatter = new Intl.NumberFormat('en-PH', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatPhp(amount: number | null | undefined): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return '₱0.00'
  }
  return `₱${phpFormatter.format(amount)}`
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 B'
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} B`
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function computeTurnaroundSeconds(
  createdAt: string,
  completedAt: string | null | undefined,
): number | null {
  if (!completedAt) {
    return null
  }
  const startMs = Date.parse(createdAt)
  const endMs = Date.parse(completedAt)
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return null
  }
  return Math.max(0, Math.round((endMs - startMs) / 1000))
}
