import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  CategoryFilter,
  JobCategory,
  ServicePreset,
} from '../data/labPresets'
import type { CheckoutResponse } from '../types/order'
import { formatPhp } from '../utils/formatters'
import {
  fromApiCategory,
  getDefaultSpecsForCategory,
  type CartItem,
  type CustomJobData,
  type JobSpecs,
} from '../utils/pricing'
import {
  loadCartDraft,
  loadSubmittedTickets,
  saveCartDraft,
  saveSubmittedTickets,
  type SubmittedTicketRecord,
} from '../utils/storage'
import { CheckoutCartPanel } from './CheckoutCartPanel'
import { ClaimStubModal } from './ClaimStubModal'
import {
  JobConfigDrawer,
  type JobConfigDrawerDraft,
} from './JobConfigDrawer'
import { ReadOnlyLiveQueueTracker } from './ReadOnlyLiveQueueTracker'
import { ServicePresetGrid } from './ServicePresetGrid'

interface DrawerState {
  key: number
  draft: JobConfigDrawerDraft
}

export function StudentStation() {
  const itemCounterRef = useRef(0)
  const drawerKeyRef = useRef(0)

  const [initialDraft] = useState(() => loadCartDraft())
  const [activeCategory, setActiveCategory] =
    useState<CategoryFilter>('All Jobs')
  const [cartItems, setCartItems] = useState<CartItem[]>(initialDraft.cartItems)
  const [requesterName, setRequesterName] = useState(initialDraft.requesterName)
  const [submittedTickets, setSubmittedTickets] = useState<
    SubmittedTicketRecord[]
  >(() => loadSubmittedTickets())
  const [drawerState, setDrawerState] = useState<DrawerState | null>(null)
  const [claimStub, setClaimStub] = useState<CheckoutResponse | null>(null)

  useEffect(() => {
    saveCartDraft({ cartItems, requesterName })
  }, [cartItems, requesterName])

  useEffect(() => {
    saveSubmittedTickets(submittedTickets)
  }, [submittedTickets])

  const quotedItems = useMemo(
    () => cartItems.filter((item) => !item.customJob),
    [cartItems],
  )
  const hasPendingQuote = useMemo(
    () => cartItems.some((item) => Boolean(item.customJob)),
    [cartItems],
  )

  const totalDurationMinutes = useMemo(
    () => quotedItems.reduce((sum, item) => sum + item.burstMinutes, 0),
    [quotedItems],
  )

  const totalPricePhp = useMemo(
    () => quotedItems.reduce((sum, item) => sum + item.pricePhp, 0),
    [quotedItems],
  )

  const openDrawer = useCallback((draft: JobConfigDrawerDraft) => {
    drawerKeyRef.current += 1
    setDrawerState({
      key: drawerKeyRef.current,
      draft,
    })
  }, [])

  const handleConfigurePreset = useCallback(
    (preset: ServicePreset) => {
      openDrawer({
        mode: 'add',
        isCustomRequest: false,
        title: preset.name,
        specs: { ...preset.defaultSpecs },
        notes: '',
        customJob: null,
        file: null,
        fileName: null,
      })
    },
    [openDrawer],
  )

  const handleOpenCustomJob = useCallback(
    (defaultCategory?: JobCategory) => {
      const category = defaultCategory ?? 'CNC Milling'
      openDrawer({
        mode: 'add',
        isCustomRequest: true,
        title: '',
        specs: getDefaultSpecsForCategory(category),
        notes: '',
        customJob: {
          specsText: '',
        },
        file: null,
        fileName: null,
      })
    },
    [openDrawer],
  )

  const handleEditItem = useCallback(
    (item: CartItem) => {
      openDrawer({
        mode: 'edit',
        isCustomRequest: Boolean(item.customJob),
        editingItemId: item.id,
        title: item.title,
        specs: { ...item.specs },
        notes: item.notes,
        customJob: item.customJob ? { ...item.customJob } : null,
        file: item.file,
        fileName: item.fileName,
      })
    },
    [openDrawer],
  )

  const handleSaveDrawer = useCallback(
    (result: {
      editingItemId?: string
      title: string
      specs: JobSpecs
      notes: string
      customJob?: CustomJobData | null
      burstMinutes: number
      pricePhp: number
      specsSummary: string
      file: File | null
      fileName: string | null
    }) => {
      if (result.editingItemId) {
        setCartItems((prev) =>
          prev.map((item) =>
            item.id === result.editingItemId
              ? {
                  ...item,
                  title: result.title,
                  specs: result.specs,
                  notes: result.notes,
                  customJob: result.customJob ?? null,
                  burstMinutes: result.burstMinutes,
                  pricePhp: result.pricePhp,
                  specsSummary: result.specsSummary,
                  file: result.file,
                  fileName: result.fileName,
                }
              : item,
          ),
        )
      } else {
        itemCounterRef.current += 1
        const nextItem: CartItem = {
          id: `job-${Date.now()}-${itemCounterRef.current}`,
          title: result.title,
          specs: result.specs,
          notes: result.notes,
          customJob: result.customJob ?? null,
          burstMinutes: result.burstMinutes,
          pricePhp: result.pricePhp,
          specsSummary: result.specsSummary,
          file: result.file,
          fileName: result.fileName,
        }
        setCartItems((prev) => [...prev, nextItem])
      }
      setDrawerState(null)
    },
    [],
  )

  const handleRemoveItem = useCallback((id: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== id))
    setDrawerState((prev) =>
      prev?.draft.editingItemId === id ? null : prev,
    )
  }, [])

  const handleClearCart = useCallback(() => {
    setCartItems([])
    setRequesterName('')
  }, [])

  const handleCheckoutSuccess = useCallback((response: CheckoutResponse) => {
    setCartItems([])
    setRequesterName('')
    setClaimStub(response)
    setSubmittedTickets((prev) => {
      const nextEntries: SubmittedTicketRecord[] = response.tickets.map(
        ({ order }) => ({
          id: order.id,
          category: fromApiCategory(order.category) ?? undefined,
          customerName: order.customerName,
          estimatedPrepTime: order.estimatedPrepTime,
          submittedAt: order.createdAt,
          batchCode: response.batchCode,
          price: order.price ?? null,
        }),
      )
      const existingIds = new Set(nextEntries.map((t) => t.id))
      return [
        ...nextEntries,
        ...prev.filter((t) => !existingIds.has(t.id)),
      ].slice(0, 10)
    })
  }, [])

  const handlePruneInactiveTickets = useCallback(
    (activeIds: ReadonlySet<number>) => {
      setSubmittedTickets((prev) => {
        const next = prev.filter((t) => activeIds.has(t.id))
        return next.length === prev.length ? prev : next
      })
    },
    [],
  )

  const handleNextCustomer = useCallback(() => {
    setClaimStub(null)
    setSubmittedTickets([])
  }, [])

  function scrollToCheckoutCart() {
    const target = document.getElementById('checkout-cart')
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <main
      id="main-content"
      className={`mx-auto flex w-full max-w-[1440px] flex-col gap-4 overflow-x-clip px-4 py-4 sm:px-6 ${
        cartItems.length > 0 ? 'pb-28 lg:pb-4' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)] sm:text-xl">
          Print &amp; Fabrication Order Desk
        </h1>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
        <div className="flex h-full min-h-0 min-w-0 flex-col gap-3.5 lg:col-span-8">
          <ServicePresetGrid
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
            onConfigurePreset={handleConfigurePreset}
            onOpenCustomJob={handleOpenCustomJob}
          />
        </div>

        <div className="flex h-full min-h-0 min-w-0 flex-col lg:col-span-4">
          <CheckoutCartPanel
            cartItems={cartItems}
            requesterName={requesterName}
            onRequesterNameChange={setRequesterName}
            onEditItem={handleEditItem}
            onRemoveItem={handleRemoveItem}
            onClearCart={handleClearCart}
            onCheckoutSuccess={handleCheckoutSuccess}
          />
        </div>
      </div>

      <ReadOnlyLiveQueueTracker
        myTickets={submittedTickets}
        onPruneInactiveTickets={handlePruneInactiveTickets}
      />

      {cartItems.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-[var(--brand-amber)] bg-[var(--bg-panel)] px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] lg:hidden">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                {cartItems.length} {cartItems.length === 1 ? 'job' : 'jobs'} in
                cart
              </p>
              <p className="truncate font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                {hasPendingQuote
                  ? quotedItems.length > 0
                    ? `${totalDurationMinutes} min + TBD · ${formatPhp(totalPricePhp)} + TBD`
                    : 'Staff Review · ₱ TBD'
                  : `${totalDurationMinutes} min · ${formatPhp(totalPricePhp)}`}
              </p>
            </div>
            <button
              type="button"
              onClick={scrollToCheckoutCart}
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              Review &amp; Checkout
            </button>
          </div>
        </div>
      ) : null}

      {drawerState ? (
        <JobConfigDrawer
          key={drawerState.key}
          draft={drawerState.draft}
          onClose={() => setDrawerState(null)}
          onSave={handleSaveDrawer}
          onRemoveItem={handleRemoveItem}
        />
      ) : null}

      {claimStub ? (
        <ClaimStubModal
          receipt={claimStub}
          onClose={() => setClaimStub(null)}
          onNextCustomer={handleNextCustomer}
        />
      ) : null}
    </main>
  )
}
