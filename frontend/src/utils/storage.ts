import type { JobCategory } from '../data/labPresets'
import {
  CUSTOM_REQUEST_DEFAULT_BURST_MINUTES,
  calculateJobEstimate,
  formatCustomSpecsSummary,
  type CartItem,
  type CustomJobData,
  type JobSpecs,
} from './pricing'

export interface SubmittedTicketRecord {
  id: number
  category?: JobCategory
  customerName: string
  estimatedPrepTime: number
  submittedAt: string
  batchCode?: string | null
  price?: number | null
}

interface StoredCartItem {
  id: string
  title: string
  specs: JobSpecs
  notes?: string
  customJob?: CustomJobData | null
  fileName: string | null
}

export interface CartDraftState {
  cartItems: CartItem[]
  requesterName: string
}

const CART_DRAFT_STORAGE_KEY = 'printforge-kiosk-cart-v2'
const TICKETS_STORAGE_KEY = 'sjf-lab-submitted-tickets-v1'
const MAX_SAVED_TICKETS = 10

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isValidSpecs(specs: unknown): specs is JobSpecs {
  if (!isRecord(specs) || typeof specs.category !== 'string') {
    return false
  }
  return (
    specs.category === 'Document Print' ||
    specs.category === 'Photo Batch' ||
    specs.category === '3D Print' ||
    specs.category === 'CNC Milling'
  )
}

function isValidCustomJob(value: unknown): value is CustomJobData {
  if (!isRecord(value)) {
    return false
  }
  return typeof value.specsText === 'string'
}

function restoreCartItem(entry: unknown): CartItem | null {
  if (
    !isRecord(entry) ||
    typeof entry.id !== 'string' ||
    typeof entry.title !== 'string' ||
    !isValidSpecs(entry.specs)
  ) {
    return null
  }
  const notes = typeof entry.notes === 'string' ? entry.notes : ''
  const customJob = isValidCustomJob(entry.customJob)
    ? { specsText: entry.customJob.specsText }
    : null
  if (customJob) {
    return {
      id: entry.id,
      title: entry.title,
      specs: entry.specs,
      notes,
      customJob,
      burstMinutes: CUSTOM_REQUEST_DEFAULT_BURST_MINUTES,
      pricePhp: 0,
      specsSummary: formatCustomSpecsSummary(customJob.specsText),
      file: null,
      fileName: typeof entry.fileName === 'string' ? entry.fileName : null,
    }
  }
  const estimate = calculateJobEstimate(entry.specs, notes)
  return {
    id: entry.id,
    title: entry.title,
    specs: entry.specs,
    notes,
    customJob: null,
    burstMinutes: estimate.burstMinutes,
    pricePhp: estimate.pricePhp,
    specsSummary: estimate.specsSummary,
    file: null,
    fileName: typeof entry.fileName === 'string' ? entry.fileName : null,
  }
}

export function loadCartDraft(): CartDraftState {
  try {
    const raw = window.localStorage.getItem(CART_DRAFT_STORAGE_KEY)
    if (!raw) {
      return { cartItems: [], requesterName: '' }
    }
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) {
      return { cartItems: [], requesterName: '' }
    }
    const cartItems = Array.isArray(parsed.cartItems)
      ? parsed.cartItems
          .map(restoreCartItem)
          .filter((item): item is CartItem => item !== null)
      : []
    const requesterName =
      typeof parsed.requesterName === 'string' ? parsed.requesterName : ''
    return { cartItems, requesterName }
  } catch {
    return { cartItems: [], requesterName: '' }
  }
}

export function saveCartDraft(draft: CartDraftState): void {
  try {
    if (draft.cartItems.length === 0 && draft.requesterName.length === 0) {
      window.localStorage.removeItem(CART_DRAFT_STORAGE_KEY)
      return
    }
    const serializableItems: StoredCartItem[] = draft.cartItems.map((item) => ({
      id: item.id,
      title: item.title,
      specs: item.specs,
      notes: item.notes,
      customJob: item.customJob ?? null,
      fileName: item.fileName,
    }))
    window.localStorage.setItem(
      CART_DRAFT_STORAGE_KEY,
      JSON.stringify({
        cartItems: serializableItems,
        requesterName: draft.requesterName,
      }),
    )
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
