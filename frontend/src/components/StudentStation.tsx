import { ChevronDown, ChevronUp, HelpCircle } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  CATEGORY_GUIDANCE,
  MAX_BATCH_BURST_MINUTES,
  type BatchItem,
  type CategoryFilter,
  type JobCategory,
  type ServicePreset,
} from '../data/labPresets'
import {
  loadStudentDraft,
  loadSubmittedTickets,
  saveStudentDraft,
  saveSubmittedTickets,
  type SubmittedTicketRecord,
} from '../utils/storage'
import { CustomJobEntry, type CustomDraftSnapshot } from './CustomJobEntry'
import {
  JobSubmissionForm,
  type CreatedTicketSummary,
} from './JobSubmissionForm'
import { ReadOnlyLiveQueueTracker } from './ReadOnlyLiveQueueTracker'
import { ServicePresetGrid } from './ServicePresetGrid'

const EMPTY_CUSTOM_DRAFT: CustomDraftSnapshot = {
  filename: '',
  category: 'Document Print',
  durationText: '',
}

export function StudentStation() {
  const customCounterRef = useRef(0)
  const guidePanelId = useId()

  const [initialDraft] = useState(() => loadStudentDraft())
  const [activeCategory, setActiveCategory] =
    useState<CategoryFilter>('All Jobs')
  const [batchItems, setBatchItems] = useState<BatchItem[]>(
    initialDraft.batchItems,
  )
  const [requesterName, setRequesterName] = useState(
    initialDraft.requesterName,
  )
  const [submittedTickets, setSubmittedTickets] = useState<
    SubmittedTicketRecord[]
  >(() => loadSubmittedTickets())
  const [lastConfirmedTickets, setLastConfirmedTickets] = useState<
    CreatedTicketSummary[]
  >([])
  const [pendingCustomDraft, setPendingCustomDraft] =
    useState<CustomDraftSnapshot>(EMPTY_CUSTOM_DRAFT)
  const [showGuide, setShowGuide] = useState(false)

  useEffect(() => {
    saveStudentDraft({ batchItems, requesterName })
  }, [batchItems, requesterName])

  useEffect(() => {
    saveSubmittedTickets(submittedTickets)
  }, [submittedTickets])

  const totalDurationMinutes = useMemo(
    () =>
      batchItems.reduce(
        (sum, item) => sum + item.burstMinutes * item.quantity,
        0,
      ),
    [batchItems],
  )

  const totalItemCount = useMemo(
    () => batchItems.reduce((sum, item) => sum + item.quantity, 0),
    [batchItems],
  )

  const quantitiesById = useMemo(() => {
    const map: Record<string, number> = {}
    for (const item of batchItems) {
      if (!item.isCustom) {
        map[item.id] = item.quantity
      }
    }
    return map
  }, [batchItems])

  const handleAdjustPreset = useCallback(
    (preset: ServicePreset, delta: number) => {
      if (
        delta > 0 &&
        totalDurationMinutes + delta * preset.burstMinutes >
          MAX_BATCH_BURST_MINUTES
      ) {
        return
      }

      setBatchItems((prev) => {
        const existingIndex = prev.findIndex(
          (item) => !item.isCustom && item.id === preset.id,
        )
        const currentQty =
          existingIndex >= 0 ? prev[existingIndex].quantity : 0
        const nextQty = currentQty + delta

        if (nextQty <= 0) {
          return existingIndex >= 0
            ? prev.filter((_, idx) => idx !== existingIndex)
            : prev
        }

        if (existingIndex >= 0) {
          return prev.map((item, idx) =>
            idx === existingIndex ? { ...item, quantity: nextQty } : item,
          )
        }
        return [
          ...prev,
          {
            id: preset.id,
            name: preset.name,
            category: preset.category,
            burstMinutes: preset.burstMinutes,
            quantity: nextQty,
            isCustom: false,
          },
        ]
      })
    },
    [totalDurationMinutes],
  )

  const handleAddCustomJob = useCallback(
    (custom: { name: string; category: JobCategory; burstMinutes: number }) => {
      if (totalDurationMinutes + custom.burstMinutes > MAX_BATCH_BURST_MINUTES) {
        return
      }

      setBatchItems((prev) => {
        const existingIndex = prev.findIndex(
          (item) =>
            item.isCustom &&
            item.name === custom.name &&
            item.category === custom.category &&
            item.burstMinutes === custom.burstMinutes,
        )
        if (existingIndex >= 0) {
          return prev.map((item, idx) =>
            idx === existingIndex
              ? { ...item, quantity: item.quantity + 1 }
              : item,
          )
        }

        customCounterRef.current += 1
        return [
          ...prev,
          {
            id: `custom-${Date.now()}-${customCounterRef.current}`,
            name: custom.name,
            category: custom.category,
            burstMinutes: custom.burstMinutes,
            quantity: 1,
            isCustom: true,
          },
        ]
      })
    },
    [totalDurationMinutes],
  )

  const handleIncludeCustomDraft = useCallback((): boolean => {
    const trimmedName = pendingCustomDraft.filename.trim()
    const trimmedDuration = pendingCustomDraft.durationText.trim()
    const duration =
      trimmedDuration.length > 0
        ? Number(trimmedDuration)
        : CATEGORY_GUIDANCE[pendingCustomDraft.category].suggestedMinutes

    if (
      trimmedName.length === 0 ||
      !Number.isInteger(duration) ||
      duration < 1 ||
      totalDurationMinutes + duration > MAX_BATCH_BURST_MINUTES
    ) {
      return false
    }

    handleAddCustomJob({
      name: trimmedName,
      category: pendingCustomDraft.category,
      burstMinutes: duration,
    })
    setPendingCustomDraft((prev) => ({
      ...prev,
      filename: '',
      durationText: '',
    }))
    return true
  }, [handleAddCustomJob, pendingCustomDraft, totalDurationMinutes])

  const handleRemoveItem = useCallback((id: string) => {
    setBatchItems((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const handleCategorySubmitted = useCallback((category: JobCategory) => {
    setBatchItems((prev) => prev.filter((item) => item.category !== category))
  }, [])

  const handleClearBatch = useCallback(() => {
    setBatchItems([])
    setRequesterName('')
    setPendingCustomDraft(EMPTY_CUSTOM_DRAFT)
  }, [])

  const handleTicketsConfirmed = useCallback(
    (tickets: CreatedTicketSummary[]) => {
      setLastConfirmedTickets(tickets)
      setRequesterName('')
      setSubmittedTickets((prev) => {
        const nextEntries: SubmittedTicketRecord[] = tickets.map(
          ({ order, category }) => ({
            id: order.id,
            category,
            customerName: order.customerName,
            estimatedPrepTime: order.estimatedPrepTime,
            submittedAt: order.createdAt,
          }),
        )
        const existingIds = new Set(nextEntries.map((t) => t.id))
        return [
          ...nextEntries,
          ...prev.filter((t) => !existingIds.has(t.id)),
        ].slice(0, 10)
      })
    },
    [],
  )

  const handleDismissConfirmation = useCallback(() => {
    setLastConfirmedTickets([])
  }, [])

  const handleClearMyTickets = useCallback(() => {
    setSubmittedTickets([])
  }, [])

  function scrollToBatchSummary() {
    const target = document.getElementById('batch-summary')
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <main
      id="main-content"
      className={`mx-auto flex max-w-[1440px] flex-col gap-3.5 px-4 py-3.5 sm:px-6 ${
        batchItems.length > 0 ? 'pb-28 lg:pb-4' : ''
      }`}
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)] sm:text-xl">
            Student Self-Service Station
          </h1>

          <button
            type="button"
            aria-expanded={showGuide}
            aria-controls={guidePanelId}
            onClick={() => setShowGuide((prev) => !prev)}
            className="touch-target inline-flex items-center gap-1.5 rounded border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-control-hover)] hover:bg-[var(--bg-subtle)]"
          >
            <HelpCircle className="size-3.5" aria-hidden="true" />
            <span>How Queue Order Works</span>
            {showGuide ? (
              <ChevronUp className="size-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="size-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {showGuide ? (
          <div
            id={guidePanelId}
            className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3 text-xs leading-relaxed text-[var(--ink-muted)]"
          >
            <p className="font-semibold text-[var(--ink-primary)]">
              Shortest Job First (Non-Preemptive SJF) Scheduling
            </p>
            <ul role="list" className="mt-1.5 m-0 list-disc space-y-1 pl-4">
              <li>
                Jobs in the waiting queue run in ascending order of{' '}
                <strong>estimated duration</strong>; ties break by earliest
                submission time.
              </li>
              <li>
                Once a technician starts a job on a printer or CNC mill, it runs
                to completion without interruption.
              </li>
              <li>
                Each batch is capped at <strong>240 minutes</strong>; mixed job
                categories automatically split into separate tickets so quick
                prints finish promptly.
              </li>
            </ul>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_372px]">
        <div className="flex min-w-0 flex-col gap-3.5">
          <ServicePresetGrid
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            quantitiesById={quantitiesById}
            totalDurationMinutes={totalDurationMinutes}
            onAdjustPreset={handleAdjustPreset}
          />

          <CustomJobEntry
            totalDurationMinutes={totalDurationMinutes}
            draft={pendingCustomDraft}
            onDraftChange={setPendingCustomDraft}
            onAddCustomJob={handleAddCustomJob}
          />
        </div>

        <JobSubmissionForm
          batchItems={batchItems}
          totalDurationMinutes={totalDurationMinutes}
          requesterName={requesterName}
          onRequesterNameChange={setRequesterName}
          pendingCustomDraft={pendingCustomDraft}
          onIncludeCustomDraft={handleIncludeCustomDraft}
          onRemoveItem={handleRemoveItem}
          onCategorySubmitted={handleCategorySubmitted}
          onClearBatch={handleClearBatch}
          onTicketsConfirmed={handleTicketsConfirmed}
          lastConfirmedTickets={lastConfirmedTickets}
          onDismissConfirmation={handleDismissConfirmation}
        />
      </div>

      <ReadOnlyLiveQueueTracker
        myTickets={submittedTickets}
        onClearMyTickets={handleClearMyTickets}
      />

      {batchItems.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-[var(--accent-primary)] bg-[var(--bg-panel)] px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] lg:hidden">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'} in
                batch
              </p>
              <p className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                {totalDurationMinutes} / {MAX_BATCH_BURST_MINUTES} min est.
              </p>
            </div>
            <button
              type="button"
              onClick={scrollToBatchSummary}
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              Review &amp; Submit
            </button>
          </div>
        </div>
      ) : null}
    </main>
  )
}
