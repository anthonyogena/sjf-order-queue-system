import { AlertCircle, Minus, Plus } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  CATEGORY_FILTERS,
  CATEGORY_THEME,
  LAB_PRESETS,
  MAX_BATCH_BURST_MINUTES,
  type CategoryFilter,
  type ServicePreset,
} from '../data/labPresets'
import { CategoryBadge } from './CategoryBadge'

interface ServicePresetGridProps {
  activeCategory: CategoryFilter
  onCategoryChange: (category: CategoryFilter) => void
  quantitiesById: Record<string, number>
  totalDurationMinutes: number
  onAdjustPreset: (preset: ServicePreset, delta: number) => void
}

function toTabSlug(category: CategoryFilter): string {
  return category.toLowerCase().replace(/[^a-z0-9]+/g, '-')
}

export function ServicePresetGrid({
  activeCategory,
  onCategoryChange,
  quantitiesById,
  totalDurationMinutes,
  onAdjustPreset,
}: ServicePresetGridProps) {
  const baseId = useId()
  const panelId = `${baseId}-preset-panel`
  const tabListRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const [scrollEdges, setScrollEdges] = useState({ left: false, right: false })
  const [liveAnnouncement, setLiveAnnouncement] = useState('')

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

  const remainingMinutes = Math.max(
    0,
    MAX_BATCH_BURST_MINUTES - totalDurationMinutes,
  )
  const blockedPresetsCount = visiblePresets.filter(
    (p) => p.burstMinutes > remainingMinutes,
  ).length

  const handleStep = useCallback(
    (preset: ServicePreset, delta: number, currentQty: number) => {
      const nextQty = Math.max(0, currentQty + delta)
      const nextTotal = totalDurationMinutes + delta * preset.burstMinutes
      onAdjustPreset(preset, delta)
      setLiveAnnouncement(
        `${preset.name} quantity set to ${nextQty}. Total estimated duration ${Math.max(0, nextTotal)} minutes.`,
      )
    },
    [onAdjustPreset, totalDurationMinutes],
  )

  const activeTabId = `${baseId}-tab-${toTabSlug(activeCategory)}`

  return (
    <section
      aria-labelledby="preset-catalog-heading"
      className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-well)] px-3.5 py-2">
        <h2
          id="preset-catalog-heading"
          className="text-sm font-semibold tracking-tight text-[var(--ink-primary)] sm:text-base"
        >
          Standard Lab Presets
        </h2>
        <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
          {remainingMinutes} min remaining ({MAX_BATCH_BURST_MINUTES} min cap)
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

      <div className="flex flex-col gap-2.5 p-3">
        {blockedPresetsCount > 0 ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-md border border-[var(--status-pending-border)] bg-[var(--status-pending-bg)] px-3 py-2 text-xs text-[var(--status-pending-ink)]"
          >
            <AlertCircle
              className="mt-0.5 size-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>
              {remainingMinutes === 0
                ? `Batch reached the ${MAX_BATCH_BURST_MINUTES}-minute limit. Remove an item or clear the batch to add more.`
                : `Only ${remainingMinutes} min remaining in the ${MAX_BATCH_BURST_MINUTES}-minute batch cap; longer presets are locked.`}
            </span>
          </div>
        ) : null}

        <div aria-live="polite" className="visually-hidden">
          {liveAnnouncement}
        </div>

        <div
          id={panelId}
          role="tabpanel"
          aria-labelledby={activeTabId}
          tabIndex={0}
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3"
        >
          {visiblePresets.map((preset) => {
            const quantity = quantitiesById[preset.id] ?? 0
            const canAddMore = preset.burstMinutes <= remainingMinutes
            const qtyValueId = `${baseId}-qty-${preset.id}`
            const theme = CATEGORY_THEME[preset.category]

            return (
              <article
                key={preset.id}
                className={`flex min-w-0 flex-col justify-between gap-2 rounded-md border p-3 transition-colors ${
                  quantity > 0
                    ? theme.activeCardClass
                    : `border-[var(--border-hairline)] bg-[var(--bg-panel)] ${theme.leftAccentClass}`
                }`}
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <CategoryBadge category={preset.category} />
                    <span className="shrink-0 rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--ink-primary)]">
                      {preset.burstMinutes} min
                    </span>
                  </div>

                  <h3 className="text-[13px] font-semibold leading-snug text-[var(--ink-primary)]">
                    {preset.name}
                  </h3>

                  <p className="text-xs leading-snug text-[var(--ink-muted)]">
                    {preset.description}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2">
                  <span className="text-xs font-medium text-[var(--ink-muted)]">
                    Quantity
                  </span>
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={quantity === 0}
                      onClick={() => handleStep(preset, -1, quantity)}
                      aria-label={`Remove one ${preset.name}`}
                      className="touch-target inline-flex min-w-11 items-center justify-center rounded border border-[var(--border-control)] bg-[var(--bg-panel)] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-control-hover)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-40 [@media(pointer:fine)_and_(min-width:768px)]:min-w-8 [@media(pointer:fine)_and_(min-width:768px)]:min-h-8"
                    >
                      <Minus className="size-3.5" aria-hidden="true" />
                    </button>
                    <span
                      id={qtyValueId}
                      className="min-w-6 text-center font-mono text-sm font-semibold tabular-nums text-[var(--ink-primary)]"
                    >
                      {quantity}
                    </span>
                    <button
                      type="button"
                      disabled={!canAddMore}
                      onClick={() => handleStep(preset, 1, quantity)}
                      aria-label={`Add one ${preset.name}`}
                      aria-describedby={qtyValueId}
                      className="touch-target inline-flex min-w-11 items-center justify-center rounded border border-[var(--border-control)] bg-[var(--bg-panel)] text-[var(--ink-primary)] transition-colors hover:border-[var(--border-control-hover)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-40 [@media(pointer:fine)_and_(min-width:768px)]:min-w-8 [@media(pointer:fine)_and_(min-width:768px)]:min-h-8"
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
