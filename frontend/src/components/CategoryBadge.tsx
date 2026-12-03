import { Box, Cog, FileText, Image } from 'lucide-react'
import { CATEGORY_THEME, type JobCategory } from '../data/labPresets'

const CATEGORY_ICONS: Record<JobCategory, typeof FileText> = {
  'Document Print': FileText,
  'Photo Batch': Image,
  '3D Print': Box,
  'CNC Milling': Cog,
}

export function CategoryBadge({ category }: { category: JobCategory }) {
  const { badgeClass } = CATEGORY_THEME[category]
  const Icon = CATEGORY_ICONS[category]
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${badgeClass}`}
    >
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      <span>{category}</span>
    </span>
  )
}
