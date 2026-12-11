import {
  calculateJobEstimate,
  type JobCategory,
  type JobSpecs,
} from '../utils/pricing'

export type { JobCategory }

export type CategoryFilter = 'All Jobs' | JobCategory

export interface ServicePreset {
  id: string
  name: string
  category: JobCategory
  burstMinutes: number
  basePricePhp: number
  rateLabel: string
  description: string
  defaultSpecs: JobSpecs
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
    acceptedFiles: '.png, .jpg, .jpeg',
    durationGuide: '3 min per 4×6 proof batch; 10 min for A4 sheets',
    placeholderFile: 'studio_proofs_4x6.png',
    suggestedMinutes: 3,
  },
  '3D Print': {
    acceptedFiles: '.stl, .3mf, .obj',
    durationGuide: '15–60 min for small brackets; 90+ min for large parts',
    placeholderFile: 'gear_mount_v2.stl',
    suggestedMinutes: 45,
  },
  'CNC Milling': {
    acceptedFiles: '.gcode, .dxf, .step',
    durationGuide: '25–90 min depending on stock material & toolpath pass',
    placeholderFile: 'aluminum_bracket_6061.dxf',
    suggestedMinutes: 90,
  },
}

function buildPreset(
  id: string,
  name: string,
  rateLabel: string,
  description: string,
  defaultSpecs: JobSpecs,
): ServicePreset {
  const estimate = calculateJobEstimate(defaultSpecs)
  return {
    id,
    name,
    category: defaultSpecs.category,
    burstMinutes: estimate.burstMinutes,
    basePricePhp: estimate.pricePhp,
    rateLabel,
    description,
    defaultSpecs,
  }
}

export const LAB_PRESETS: readonly ServicePreset[] = [
  buildPreset(
    'standard-lab-sheet',
    'Standard Lab Sheet (1–5 pages)',
    '₱3/page B&W · ₱10/page Colored',
    'Laser document print on A4, Short, or Long bond paper.',
    {
      category: 'Document Print',
      pages: 5,
      copies: 1,
      colorMode: 'BW',
      paperSize: 'A4',
      duplex: false,
    },
  ),
  buildPreset(
    'photo-print-batch',
    'Photo & ID Print Batch',
    'ID ₱20–₱30 · 4×6 ₱15 · A4 ₱45',
    '1×1, 2×2, Passport ID packages or glossy/matte photo prints.',
    {
      category: 'Photo Batch',
      photoSize: '4x6',
      quantity: 4,
      finish: 'GLOSSY',
    },
  ),
  buildPreset(
    'thesis-binding-print',
    'Thesis Colored Print Run',
    '₱10/page Colored · Single or Duplex',
    'Full-color academic manuscript run with double-sided option.',
    {
      category: 'Document Print',
      pages: 40,
      copies: 1,
      colorMode: 'COLOR',
      paperSize: 'A4',
      duplex: true,
    },
  ),
  buildPreset(
    'pla-prototype-3d',
    'PLA Prototype 3D Print',
    '₱50 setup + ₱8–₱12/g filament',
    'Standard 0.20mm filament fabrication bed slot (PLA, PETG, or ABS).',
    {
      category: '3D Print',
      material: 'PLA',
      filamentGrams: 45,
      quality: 'STANDARD',
    },
  ),
  buildPreset(
    'cnc-aluminum-bracket',
    'CNC Aluminum Bracket',
    '₱120–₱280 stock + milling pass',
    '3-axis stock milling for Acrylic, Plywood, or 6061 Aluminum.',
    {
      category: 'CNC Milling',
      stockMaterial: 'ALUMINUM',
      complexity: '3D_RELIEF',
    },
  ),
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
