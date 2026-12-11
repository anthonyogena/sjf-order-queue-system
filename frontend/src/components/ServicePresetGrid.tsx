import { SlidersHorizontal } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  CATEGORY_FILTERS,
  CATEGORY_THEME,
  LAB_PRESETS,
  type CategoryFilter,
  type JobCategory,
  type ServicePreset,
} from '../data/labPresets'
import { formatPhp } from '../utils/formatters'
import { CategoryBadge } from './CategoryBadge'

interface ServicePresetGridProps {
  activeCategory: CategoryFilter
  onCategoryChange: (category: CategoryFilter) => void
  onConfigurePreset: (preset: ServicePreset) => void
  onOpenCustomJob: (defaultCategory?: JobCategory) => void
}

function toTabSlug(category: CategoryFilter): string {
  return category.toLowerCase().replace(/[^a-z0-9]+/g, '-')
}

export function ServicePresetGrid({
  activeCategory,
  onCategoryChange,
  onConfigurePreset,
  onOpenCustomJob,
}: ServicePresetGridProps) {
  const baseId = useId()
  const panelId = `${baseId}-preset-panel`
  const tabListRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const [scrollEdges, setScrollEdges] = useState({ left: false, right: false })

  const visiblePresets = useMemo(
    () =>
      activeCategory === 'All Jobs'
        ? LAB_PRESETS
        : LAB_PRESETS.filter((preset) => preset.category === activeCategory),
    [activeCategory],
  )

  const syncScrollEdges = useCallback(() => {
    const el = tabListRef.current
    if (!el) {
      return
    }
    const left = el.scrollLeft > 4
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    setScrollEdges((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right },
    )
  }, [])

  useEffect(() => {
    syncScrollEdges()
    window.addEventListener('resize', syncScrollEdges)
    return () => window.removeEventListener('resize', syncScrollEdges)
  }, [syncScrollEdges])

  const handleTabSelect = useCallback(
    (category: CategoryFilter, index: number) => {
      onCategoryChange(category)
      tabRefs.current[index]?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      })
      window.requestAnimationFrame(syncScrollEdges)
    },
    [onCategoryChange, syncScrollEdges],
  )

  const handleTabKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
      let nextIndex = -1
      if (event.key === 'ArrowRight') {
        nextIndex = (index + 1) % CATEGORY_FILTERS.length
      } else if (event.key === 'ArrowLeft') {
        nextIndex =
          (index - 1 + CATEGORY_FILTERS.length) % CATEGORY_FILTERS.length
      } else if (event.key === 'Home') {
        nextIndex = 0
      } else if (event.key === 'End') {
        nextIndex = CATEGORY_FILTERS.length - 1
      }

      if (nextIndex >= 0) {
        event.preventDefault()
        const nextCategory = CATEGORY_FILTERS[nextIndex]
        handleTabSelect(nextCategory, nextIndex)
        tabRefs.current[nextIndex]?.focus()
      }
    },
    [handleTabSelect],
  )

  const activeTabId = `${baseId}-tab-${toTabSlug(activeCategory)}`
  const customDefaultCategory =
    activeCategory === 'All Jobs' ? undefined : activeCategory

  return (
    <section
      aria-labelledby="preset-catalog-heading"
      className="flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-well)] px-4 py-2.5">
        <h2
          id="preset-catalog-heading"
          className="text-sm font-semibold tracking-tight text-[var(--ink-primary)] sm:text-base"
        >
          PrintForge Fabrication &amp; Print Services
        </h2>
        <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
          {visiblePresets.length + 1} options
        </span>
      </div>

      <div className="relative border-b border-[var(--border-hairline)] bg-[var(--bg-panel)]">
        {scrollEdges.left ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-[var(--bg-panel)] to-transparent"
          />
        ) : null}
        {scrollEdges.right ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-[var(--bg-panel)] to-transparent"
          />
        ) : null}

        <div
          ref={tabListRef}
          role="tablist"
          aria-label="Job categories"
          onScroll={syncScrollEdges}
          className="no-scrollbar flex flex-nowrap gap-1 overflow-x-auto px-2 pt-1 pb-0"
        >
          {CATEGORY_FILTERS.map((category, index) => {
            const isSelected = activeCategory === category
            const tabId = `${baseId}-tab-${toTabSlug(category)}`
            return (
              <button
                key={category}
                id={tabId}
                ref={(el) => {
                  tabRefs.current[index] = el
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={panelId}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => handleTabSelect(category, index)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={`touch-target relative flex-none rounded-t px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  isSelected
                    ? 'bg-[var(--bg-selected)] font-semibold text-[var(--accent-primary)] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-[var(--accent-primary)]'
                    : 'text-[var(--ink-muted)] hover:bg-[var(--bg-well)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {category}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div
          id={panelId}
          role="tabpanel"
          aria-labelledby={activeTabId}
          tabIndex={0}
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3"
        >
          {visiblePresets.map((preset) => {
            const theme = CATEGORY_THEME[preset.category]

            return (
              <article
                key={preset.id}
                className={`flex h-full min-h-[228px] min-w-0 flex-col justify-between gap-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-5 transition-colors hover:border-[var(--border-control)] ${theme.leftAccentClass}`}
              >
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <CategoryBadge category={preset.category} />
                    <span className="shrink-0 rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--ink-primary)]">
                      {preset.burstMinutes} min
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold leading-snug text-[var(--ink-primary)]">
                    {preset.name}
                  </h3>

                  <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                    {preset.description}
                  </p>
                </div>

                <div className="mt-auto flex flex-col gap-2.5 border-t border-[var(--border-hairline)] pt-3">
                  <div className="flex items-end justify-between gap-2">
                    <span
                      className="min-w-0 truncate text-xs text-slate-500"
                      title={preset.rateLabel}
                    >
                      {preset.rateLabel}
                    </span>
                    <div className="shrink-0 text-right leading-tight">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        STARTS AT
                      </div>
                      <div className="font-mono text-sm font-bold tabular-nums text-[var(--ink-primary)]">
                        {formatPhp(preset.basePricePhp)}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onConfigurePreset(preset)}
                    aria-label={`Configure & Add ${preset.name}`}
                    className="touch-target inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
                  >
                    <SlidersHorizontal
                      className="size-3.5 shrink-0 text-[var(--mark-gold)]"
                      aria-hidden="true"
                    />
                    <span>Configure &amp; Add</span>
                  </button>
                </div>
              </article>
            )
          })}

          {/* 6th Card: Custom Fabrication / Special Request */}
          <article className="flex h-full min-h-[228px] min-w-0 flex-col justify-between gap-3 rounded-md border-2 border-dashed border-[var(--brand-amber)] bg-amber-50/35 p-5 transition-colors hover:bg-amber-50/70">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-950">
                  <span>Custom Spec</span>
                </span>
                <span className="shrink-0 rounded border border-amber-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--ink-muted)]">
                  Staff Review
                </span>
              </div>

              <h3 className="text-sm font-semibold leading-snug text-[var(--ink-primary)]">
                Custom Fabrication / Special Request
              </h3>

              <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                Hardbound theses, multi-part CAD assemblies, custom dimensions,
                or special finishing with reference uploads (.svg, .zip, .step).
              </p>
            </div>

            <div className="mt-auto flex flex-col gap-2.5 border-t border-amber-200/80 pt-3">
              <div className="flex items-end justify-between gap-2">
                <span
                  className="min-w-0 truncate text-xs text-slate-500"
                  title="Staff review after submission"
                >
                  Staff review after submission
                </span>
                <div className="shrink-0 text-right leading-tight">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    ESTIMATE
                  </div>
                  <div className="font-mono text-sm font-bold text-[var(--brand-amber)]">
                    Custom Quote
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenCustomJob(customDefaultCategory)}
                aria-label="Request Custom Job"
                className="touch-target inline-flex w-full items-center justify-center rounded-md bg-[var(--brand-amber)] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-amber-hover)]"
              >
                <span>Request Custom Job</span>
              </button>
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
