export type JobCategory =
  | 'Document Print'
  | 'Photo Batch'
  | '3D Print'
  | 'CNC Milling'

export type CategoryFilter = 'All Jobs' | JobCategory

export interface ServicePreset {
  id: string
  name: string
  category: JobCategory
  burstMinutes: number
  description: string
}

export interface BatchItem {
  id: string
  name: string
  category: JobCategory
  burstMinutes: number
  quantity: number
  isCustom?: boolean
}

export interface CategoryBatchGroup {
  category: JobCategory
  items: BatchItem[]
  orderItems: string[]
  totalMinutes: number
}

export const MAX_BATCH_BURST_MINUTES = 240

export const JOB_CATEGORIES: readonly JobCategory[] = [
  'Document Print',
  'Photo Batch',
  '3D Print',
  'CNC Milling',
]

export const CATEGORY_FILTERS: readonly CategoryFilter[] = [
  'All Jobs',
  ...JOB_CATEGORIES,
]

export interface CategoryTheme {
  badgeClass: string
  leftAccentClass: string
  activeCardClass: string
}

export const CATEGORY_THEME: Record<JobCategory, CategoryTheme> = {
  'Document Print': {
    badgeClass:
      'border-[var(--cat-doc-border)] bg-[var(--cat-doc-bg)] text-[var(--cat-doc-ink)]',
    leftAccentClass: 'border-l-[3px] border-l-[var(--cat-doc-accent)]',
    activeCardClass:
      'border-[var(--cat-doc-accent)] border-l-[3px] border-l-[var(--cat-doc-accent)] bg-[var(--cat-doc-tint)]',
  },
  'Photo Batch': {
    badgeClass:
      'border-[var(--cat-photo-border)] bg-[var(--cat-photo-bg)] text-[var(--cat-photo-ink)]',
    leftAccentClass: 'border-l-[3px] border-l-[var(--cat-photo-accent)]',
    activeCardClass:
      'border-[var(--cat-photo-accent)] border-l-[3px] border-l-[var(--cat-photo-accent)] bg-[var(--cat-photo-tint)]',
  },
  '3D Print': {
    badgeClass:
      'border-[var(--cat-3d-border)] bg-[var(--cat-3d-bg)] text-[var(--cat-3d-ink)]',
    leftAccentClass: 'border-l-[3px] border-l-[var(--cat-3d-accent)]',
    activeCardClass:
      'border-[var(--cat-3d-accent)] border-l-[3px] border-l-[var(--cat-3d-accent)] bg-[var(--cat-3d-tint)]',
  },
  'CNC Milling': {
    badgeClass:
      'border-[var(--cat-cnc-border)] bg-[var(--cat-cnc-bg)] text-[var(--cat-cnc-ink)]',
    leftAccentClass: 'border-l-[3px] border-l-[var(--cat-cnc-accent)]',
    activeCardClass:
      'border-[var(--cat-cnc-accent)] border-l-[3px] border-l-[var(--cat-cnc-accent)] bg-[var(--cat-cnc-tint)]',
  },
}

export const CATEGORY_GUIDANCE: Record<
  JobCategory,
  {
    acceptedFiles: string
    durationGuide: string
    placeholderFile: string
    suggestedMinutes: number
  }
> = {
  'Document Print': {
    acceptedFiles: '.pdf, .docx',
    durationGuide: '1–2 min for ≤10 pages; 15 min for bound theses',
    placeholderFile: 'lab_report_2p.pdf',
    suggestedMinutes: 5,
  },
  'Photo Batch': {
    acceptedFiles: '.png, .jpg, .tiff',
    durationGuide: '3 min per 4×6 proof batch; 10 min for posters',
    placeholderFile: 'studio_proofs_4x6.png',
    suggestedMinutes: 3,
  },
  '3D Print': {
    acceptedFiles: '.stl, .3mf, .obj',
    durationGuide: '15–60 min for small brackets; 90–180 min for large parts',
    placeholderFile: 'gear_mount_v2.stl',
    suggestedMinutes: 45,
  },
  'CNC Milling': {
    acceptedFiles: '.step, .nc, .dxf',
    durationGuide: '45–120 min depending on stock passes & deburring',
    placeholderFile: 'aluminum_bracket_6061.step',
    suggestedMinutes: 90,
  },
}

export const LAB_PRESETS: readonly ServicePreset[] = [
  {
    id: 'standard-lab-sheet',
    name: 'Standard Lab Sheet (1-5 pages)',
    category: 'Document Print',
    burstMinutes: 1,
    description: 'Single- or double-sided laser print on standard 80gsm paper.',
  },
  {
    id: 'photo-print-batch',
    name: 'Photo Print Batch (4x6)',
    category: 'Photo Batch',
    burstMinutes: 3,
    description: 'Glossy 4x6 lab photo proofs on archival inkjet stock.',
  },
  {
    id: 'thesis-binding-print',
    name: 'Thesis Binding & Print',
    category: 'Document Print',
    burstMinutes: 15,
    description: 'Full-color manuscript run with thermal or spiral binding.',
  },
  {
    id: 'pla-prototype-3d',
    name: 'PLA Prototype 3D Print',
    category: '3D Print',
    burstMinutes: 45,
    description: 'Standard 0.2mm layer PLA filament fabrication bed slot.',
  },
  {
    id: 'cnc-aluminum-bracket',
    name: 'CNC Aluminum Bracket',
    category: 'CNC Milling',
    burstMinutes: 90,
    description: '3-axis 6061 aluminum stock milling and deburring pass.',
  },
]

export function formatBatchItemLabel(
  name: string,
  category: JobCategory,
  quantity = 1,
): string {
  const base = `${name} (${category})`
  return quantity > 1 ? `${quantity}x ${base}` : base
}

export function groupBatchByCategory(
  batchItems: readonly BatchItem[],
): CategoryBatchGroup[] {
  const map = new Map<JobCategory, BatchItem[]>()
  for (const item of batchItems) {
    const existing = map.get(item.category)
    if (existing) {
      existing.push(item)
    } else {
      map.set(item.category, [item])
    }
  }

  return Array.from(map.entries()).map(([category, items]) => ({
    category,
    items,
    orderItems: items.map((item) =>
      formatBatchItemLabel(item.name, item.category, item.quantity),
    ),
    totalMinutes: items.reduce(
      (sum, item) => sum + item.burstMinutes * item.quantity,
      0,
    ),
  }))
}

const CATEGORY_MATCHER = /\((Document Print|Photo Batch|3D Print|CNC Milling)\)\s*$/

export function extractOrderCategories(
  orderItems: readonly string[],
): JobCategory[] {
  const seen = new Set<JobCategory>()
  for (const item of orderItems) {
    const match = CATEGORY_MATCHER.exec(item.trim())
    if (match) {
      seen.add(match[1] as JobCategory)
    }
  }
  return Array.from(seen)
}
