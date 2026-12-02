import type { BatchItem, JobCategory } from '../data/labPresets'

export interface SubmittedTicketRecord {
  id: number
  category?: JobCategory
  customerName: string
  estimatedPrepTime: number
  submittedAt: string
}

export interface StudentDraftState {
  batchItems: BatchItem[]
  requesterName: string
}

const DRAFT_STORAGE_KEY = 'sjf-lab-student-draft-v1'
const TICKETS_STORAGE_KEY = 'sjf-lab-submitted-tickets-v1'
const MAX_SAVED_TICKETS = 10

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isValidBatchItem(item: unknown): item is BatchItem {
  if (!isRecord(item)) {
    return false
  }
  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.category === 'string' &&
    typeof item.burstMinutes === 'number' &&
    Number.isFinite(item.burstMinutes) &&
    item.burstMinutes >= 1 &&
    typeof item.quantity === 'number' &&
    Number.isInteger(item.quantity) &&
    item.quantity >= 1
  )
}

export function loadStudentDraft(): StudentDraftState {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY)
    if (!raw) {
      return { batchItems: [], requesterName: '' }
    }
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) {
      return { batchItems: [], requesterName: '' }
    }
    const batchItems = Array.isArray(parsed.batchItems)
      ? parsed.batchItems.filter(isValidBatchItem)
      : []
    const requesterName =
      typeof parsed.requesterName === 'string' ? parsed.requesterName : ''
    return { batchItems, requesterName }
  } catch {
    return { batchItems: [], requesterName: '' }
  }
}

export function saveStudentDraft(draft: StudentDraftState): void {
  try {
    if (draft.batchItems.length === 0 && draft.requesterName.length === 0) {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY)
      return
    }
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft))
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

export function loadSubmittedTickets(): SubmittedTicketRecord[] {
  try {
    const raw = window.localStorage.getItem(TICKETS_STORAGE_KEY)
    if (!raw) {
      return []
    }
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed
      .filter(
        (entry): entry is SubmittedTicketRecord =>
          isRecord(entry) &&
          typeof entry.id === 'number' &&
          typeof entry.customerName === 'string' &&
          typeof entry.estimatedPrepTime === 'number' &&
          typeof entry.submittedAt === 'string',
      )
      .slice(0, MAX_SAVED_TICKETS)
  } catch {
    return []
  }
}

export function saveSubmittedTickets(tickets: SubmittedTicketRecord[]): void {
  try {
    if (tickets.length === 0) {
      window.localStorage.removeItem(TICKETS_STORAGE_KEY)
      return
    }
    window.localStorage.setItem(
      TICKETS_STORAGE_KEY,
      JSON.stringify(tickets.slice(0, MAX_SAVED_TICKETS)),
    )
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}
