import { Box, Cog, FileText, Image } from 'lucide-react'
import type { JobCategory } from '../data/labPresets'

const CATEGORY_CONFIG: Record<
  JobCategory,
  {
    badgeClass: string
    Icon: typeof FileText
  }
> = {
  'Document Print': {
    badgeClass:
      'border-[var(--cat-doc-border)] bg-[var(--cat-doc-bg)] text-[var(--cat-doc-ink)]',
    Icon: FileText,
  },
  'Photo Batch': {
    badgeClass:
      'border-[var(--cat-photo-border)] bg-[var(--cat-photo-bg)] text-[var(--cat-photo-ink)]',
    Icon: Image,
  },
  '3D Print': {
    badgeClass:
      'border-[var(--cat-3d-border)] bg-[var(--cat-3d-bg)] text-[var(--cat-3d-ink)]',
    Icon: Box,
  },
  'CNC Milling': {
    badgeClass:
      'border-[var(--cat-cnc-border)] bg-[var(--cat-cnc-bg)] text-[var(--cat-cnc-ink)]',
    Icon: Cog,
  },
}

export function CategoryBadge({ category }: { category: JobCategory }) {
  const { badgeClass, Icon } = CATEGORY_CONFIG[category]
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${badgeClass}`}
    >
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      <span>{category}</span>
    </span>
  )
}
