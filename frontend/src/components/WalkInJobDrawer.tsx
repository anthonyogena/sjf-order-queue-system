import {
  AlertCircle,
  FileUp,
  Loader2,
  Paperclip,
  X,
} from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { getApiErrorMessage } from '../api/orders'
import { CATEGORY_GUIDANCE, JOB_CATEGORIES } from '../data/labPresets'
import { useCheckoutOrders } from '../hooks/useOrders'
import { formatFileSize, formatPhp } from '../utils/formatters'
import { generateGuestClaimCode } from '../utils/guestCode'
import {
  calculateJobEstimate,
  detectCategoryFromFilename,
  FILE_INPUT_ACCEPT,
  formatCustomSpecsSummary,
  getDefaultSpecsForCategory,
  isAcceptedFileExtension,
  toApiCategory,
  type CncComplexity,
  type CncStockMaterial,
  type DocumentColorMode,
  type DocumentPaperSize,
  type FilamentMaterial,
  type JobCategory,
  type JobSpecs,
  type PhotoFinish,
  type PhotoSize,
  type PrintQuality,
} from '../utils/pricing'
import { CategoryBadge } from './CategoryBadge'

const MANUAL_DURATION_PRESETS = [15, 30, 60, 120] as const
const MANUAL_PRICE_PRESETS = [100, 250, 500, 1000] as const

function sanitizeDecimalInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '')
  const dotIndex = cleaned.indexOf('.')
  if (dotIndex === -1) {
    return cleaned
  }
  const whole = cleaned.slice(0, dotIndex)
  const fraction = cleaned.slice(dotIndex + 1).replace(/\./g, '').slice(0, 2)
  return `${whole}.${fraction}`
}

interface WalkInJobDrawerProps {
  onClose: () => void
}

export function WalkInJobDrawer({ onClose }: WalkInJobDrawerProps) {
  const baseId = useId()
  const titleId = `${baseId}-title`
  const customerId = `${baseId}-customer`
  const jobTitleId = `${baseId}-job-title`
  const customSpecsId = `${baseId}-custom-specs`
  const manualDurationId = `${baseId}-manual-duration`
  const manualPriceId = `${baseId}-manual-price`
  const fileInputRef = useRef<HTMLInputElement>(null)

  const checkoutMutation = useCheckoutOrders()

  const [customerName, setCustomerName] = useState('')
  const [title, setTitle] = useState('')
  const [specs, setSpecs] = useState<JobSpecs>(() =>
    getDefaultSpecsForCategory('Document Print'),
  )
  const [notes, setNotes] = useState('')
  const [isCustomQuote, setIsCustomQuote] = useState(false)
  const [customSpecsText, setCustomSpecsText] = useState('')
  const [manualDurationText, setManualDurationText] = useState('30')
  const [manualPriceText, setManualPriceText] = useState('')
  const [numericDrafts, setNumericDrafts] = useState<Record<string, string>>({})
  const [file, setFile] = useState<File | null>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const estimate = useMemo(
    () => calculateJobEstimate(specs, notes),
    [notes, specs],
  )
  const guidance = CATEGORY_GUIDANCE[specs.category]

  const parsedManualDuration = Number(manualDurationText.trim())
  const isValidManualDuration =
    /^\d+$/.test(manualDurationText.trim()) &&
    parsedManualDuration >= 1 &&
    parsedManualDuration <= 240
  const validManualDuration = isValidManualDuration ? parsedManualDuration : 0

  const trimmedPriceText = manualPriceText.trim()
  const parsedManualPrice = Number(trimmedPriceText)
  const validManualPrice =
    trimmedPriceText.length > 0 &&
    trimmedPriceText !== '.' &&
    Number.isFinite(parsedManualPrice) &&
    parsedManualPrice >= 0
      ? Math.round(parsedManualPrice * 100) / 100
      : 0

  const isCustomQuoteIncomplete =
    isCustomQuote &&
    (customSpecsText.trim().length === 0 ||
      !isValidManualDuration ||
      validManualPrice <= 0)

  function handleStationSwitch(nextCategory: JobCategory) {
    if (nextCategory === specs.category) {
      setValidationError(null)
      return
    }
    setSpecs(getDefaultSpecsForCategory(nextCategory))
    setNumericDrafts({})
    setValidationError(null)
  }

  function getNumericInputValue(field: string, fallback: number): string {
    return field in numericDrafts ? numericDrafts[field] : String(fallback)
  }

  function handleNumericFieldChange(
    field: string,
    raw: string,
    applyValid: (value: number) => void,
  ) {
    setNumericDrafts((prev) => ({ ...prev, [field]: raw }))
    setValidationError(null)
    const trimmed = raw.trim()
    if (trimmed.length > 0) {
      const parsed = Number(trimmed)
      if (Number.isFinite(parsed) && parsed >= 1) {
        applyValid(Math.round(parsed))
      }
    }
  }

  function isFieldInvalid(field: string): boolean {
    if (!(field in numericDrafts)) {
      return false
    }
    const raw = numericDrafts[field].trim()
    const val = Number(raw)
    return raw === '' || !Number.isFinite(val) || val < 1
  }

  function handleFileChosen(chosen: File | null) {
    if (!chosen) {
      return
    }
    if (!isAcceptedFileExtension(chosen.name)) {
      setValidationError(
        `Unsupported file "${chosen.name}". Accepted: .pdf, .docx, .png, .jpg, .jpeg, .stl, .3mf, .obj, .gcode, .dxf, .step, .svg, .zip.`,
      )
      return
    }
    setValidationError(null)
    setFile(chosen)
    setFileName(chosen.name)
    if (!isCustomQuote || title.trim().length === 0) {
      setTitle(chosen.name)
    }

    const detected = detectCategoryFromFilename(chosen.name)
    if (detected && detected !== specs.category) {
      setSpecs(getDefaultSpecsForCategory(detected))
      setNumericDrafts({})
    }
  }

  function handleClearFile() {
    setFile(null)
    setFileName(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    let resolvedBurstMinutes = estimate.burstMinutes
    let resolvedPricePhp = estimate.pricePhp
    let resolvedSpecsSummary = estimate.specsSummary

    if (isCustomQuote) {
      const trimmedSpecs = customSpecsText.trim()
      if (trimmedSpecs.length === 0) {
        setValidationError(
          'Enter Custom Specifications / Finishing Notes for this quote.',
        )
        return
      }
      if (!isValidManualDuration) {
        setValidationError(
          'Enter an estimated machine time between 1 and 240 minutes.',
        )
        return
      }
      if (validManualPrice <= 0) {
        setValidationError('Enter a quoted price greater than ₱0.')
        return
      }
      resolvedBurstMinutes = validManualDuration
      resolvedPricePhp = validManualPrice
      resolvedSpecsSummary = formatCustomSpecsSummary(trimmedSpecs)
    } else if (
      specs.category === 'Document Print' &&
      (isFieldInvalid('pages') ||
        isFieldInvalid('copies') ||
        specs.pages < 1 ||
        specs.copies < 1)
    ) {
      setValidationError('Pages and copies must be at least 1.')
      return
    } else if (
      specs.category === 'Photo Batch' &&
      (isFieldInvalid('quantity') || specs.quantity < 1)
    ) {
      setValidationError('Photo quantity must be at least 1.')
      return
    } else if (
      specs.category === '3D Print' &&
      (isFieldInvalid('filamentGrams') || specs.filamentGrams < 1)
    ) {
      setValidationError('Filament weight must be at least 1 gram.')
      return
    }

    setValidationError(null)
    const trimmedCustomer = customerName.trim()
    const resolvedCustomer =
      trimmedCustomer.length > 0
        ? trimmedCustomer
        : generateGuestClaimCode('Walk-In')
    const resolvedTitle =
      title.trim() ||
      fileName ||
      (isCustomQuote ? `Custom ${specs.category}` : `Walk-In ${specs.category}`)

    try {
      await checkoutMutation.mutateAsync({
        payload: {
          customerName: resolvedCustomer,
          items: [
            {
              title: resolvedTitle,
              category: toApiCategory(specs.category),
              specsSummary: resolvedSpecsSummary,
              estimatedPrepTime: resolvedBurstMinutes,
              price: resolvedPricePhp,
              fileIndex: file ? 0 : null,
            },
          ],
        },
        files: file ? [file] : [],
      })
      onClose()
    } catch {
      // Surfacing API error via checkoutMutation.error
    }
  }

  const requestError = checkoutMutation.isError
    ? getApiErrorMessage(checkoutMutation.error)
    : null
  const activeAlert = validationError ?? requestError

  const inputClass =
    'h-10 w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-1.5 text-sm text-[var(--ink-primary)] transition-colors hover:border-[var(--border-control-hover)]'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex w-full max-w-lg max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-well)] px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {isCustomQuote ? (
                <span className="inline-flex items-center rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  <span>{specs.category} · Custom Quote</span>
                </span>
              ) : (
                <CategoryBadge category={specs.category} />
              )}
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                Counter Intake
              </span>
            </div>
            <h2
              id={titleId}
              className="mt-1 truncate text-base font-bold tracking-tight text-[var(--ink-primary)]"
            >
              Walk-In Job Intake
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close walk-in intake modal"
            className="touch-target inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <form
          noValidate
          onSubmit={(e) => {
            void handleSubmit(e)
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-4 overflow-y-auto px-5 pt-4 pb-6">
            <div className="space-y-1">
              <label
                htmlFor={customerId}
                className="block text-xs font-medium text-[var(--ink-primary)]"
              >
                Customer Name (optional)
              </label>
              <input
                id={customerId}
                type="text"
                placeholder="Leave blank for auto Walk-In #XXX code"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor={jobTitleId}
                className="block text-xs font-medium text-[var(--ink-primary)]"
              >
                Job Name / File Label
              </label>
              <input
                id={jobTitleId}
                type="text"
                placeholder={guidance.placeholderFile}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--ink-primary)]">
                Intake Mode
              </span>
              <div
                role="group"
                aria-label="Walk-in intake mode"
                className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-well)] p-1"
              >
                <button
                  type="button"
                  aria-pressed={!isCustomQuote}
                  onClick={() => {
                    setIsCustomQuote(false)
                    setValidationError(null)
                  }}
                  className={`rounded-md px-2.5 py-2 text-center text-xs font-semibold transition-colors ${
                    !isCustomQuote
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--bg-panel)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  Standard Rate Calculator
                </button>
                <button
                  type="button"
                  aria-pressed={isCustomQuote}
                  onClick={() => {
                    setIsCustomQuote(true)
                    setValidationError(null)
                  }}
                  className={`inline-flex items-center justify-center rounded-md px-2.5 py-2 text-center text-xs font-semibold transition-colors ${
                    isCustomQuote
                      ? 'bg-slate-900 text-white shadow-xs ring-1 ring-amber-500/70'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--bg-panel)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <span>Custom Fabrication / Special Request</span>
                </button>
              </div>
            </div>

            {isCustomQuote ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[var(--ink-primary)]">
                    Target Machine Station
                  </span>
                  <div
                    role="group"
                    aria-label="Target machine station"
                    className="grid grid-cols-2 gap-1.5"
                  >
                    {JOB_CATEGORIES.map((category) => {
                      const selected = specs.category === category
                      return (
                        <button
                          key={category}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => handleStationSwitch(category)}
                          className={`rounded-md border px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                            selected
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-well)] text-[var(--ink-primary)] hover:border-[var(--border-control)]'
                          }`}
                        >
                          {category}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor={customSpecsId}
                    className="block text-xs font-medium text-[var(--ink-primary)]"
                  >
                    Custom Specifications / Finishing Notes{' '}
                    <span
                      aria-hidden="true"
                      className="text-[var(--status-cancel-ink)]"
                    >
                      *
                    </span>
                  </label>
                  <textarea
                    id={customSpecsId}
                    rows={3}
                    required
                    value={customSpecsText}
                    onChange={(e) => {
                      setCustomSpecsText(e.target.value)
                      setValidationError(null)
                    }}
                    placeholder="e.g. 200x150mm matte black acrylic, chamfered edges, rush assembly"
                    className="w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors hover:border-[var(--border-control-hover)]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-well)] p-3.5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor={manualDurationId}
                      className="block text-xs font-medium text-[var(--ink-primary)]"
                    >
                      Est. Machine Time (min)
                    </label>
                    <input
                      id={manualDurationId}
                      type="number"
                      min={1}
                      max={240}
                      value={manualDurationText}
                      onChange={(e) => {
                        setManualDurationText(e.target.value)
                        setValidationError(null)
                      }}
                      className={`${inputClass} font-mono tabular-nums`}
                    />
                    <div
                      role="group"
                      aria-label="Duration presets"
                      className="grid grid-cols-4 gap-1"
                    >
                      {MANUAL_DURATION_PRESETS.map((minutes) => {
                        const selected =
                          manualDurationText.trim() === String(minutes)
                        return (
                          <button
                            key={minutes}
                            type="button"
                            onClick={() => {
                              setManualDurationText(String(minutes))
                              setValidationError(null)
                            }}
                            className={`rounded border px-1.5 py-1 font-mono text-[11px] font-semibold tabular-nums transition-colors ${
                              selected
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-[var(--border-control)] bg-white text-[var(--ink-primary)] hover:bg-[var(--bg-selected)]'
                            }`}
                          >
                            {minutes}m
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={manualPriceId}
                      className="block text-xs font-medium text-[var(--ink-primary)]"
                    >
                      Quoted Price (₱)
                    </label>
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 font-mono text-sm font-semibold text-[var(--ink-muted)]"
                      >
                        ₱
                      </span>
                      <input
                        id={manualPriceId}
                        type="text"
                        inputMode="decimal"
                        value={manualPriceText}
                        onChange={(e) => {
                          setManualPriceText(
                            sanitizeDecimalInput(e.target.value),
                          )
                          setValidationError(null)
                        }}
                        placeholder="0.00"
                        className={`${inputClass} pl-7 font-mono tabular-nums`}
                      />
                    </div>
                    <div
                      role="group"
                      aria-label="Price presets"
                      className="grid grid-cols-4 gap-1"
                    >
                      {MANUAL_PRICE_PRESETS.map((amount) => {
                        const selected =
                          manualPriceText.trim() === String(amount)
                        return (
                          <button
                            key={amount}
                            type="button"
                            onClick={() => {
                              setManualPriceText(String(amount))
                              setValidationError(null)
                            }}
                            className={`rounded border px-1.5 py-1 font-mono text-[11px] font-semibold tabular-nums transition-colors ${
                              selected
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-[var(--border-control)] bg-white text-[var(--ink-primary)] hover:bg-[var(--bg-selected)]'
                            }`}
                          >
                            ₱{amount}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[var(--ink-primary)]">
                    Machine Category
                  </span>
                  <div
                    role="group"
                    aria-label="Machine category"
                    className="grid grid-cols-2 gap-1.5"
                  >
                    {JOB_CATEGORIES.map((category) => {
                      const selected = specs.category === category
                      return (
                        <button
                          key={category}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => handleStationSwitch(category)}
                          className={`rounded-md border px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                            selected
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-well)] text-[var(--ink-primary)] hover:border-[var(--border-control)]'
                          }`}
                        >
                          {category}
                        </button>
                      )
                    })}
                  </div>
                </div>

            {specs.category === 'Document Print' ? (
              <div className="space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-well)] p-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={`${baseId}-pages`}
                      className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                    >
                      Pages
                    </label>
                    <input
                      id={`${baseId}-pages`}
                      type="number"
                      min={1}
                      value={getNumericInputValue('pages', specs.pages)}
                      onChange={(e) =>
                        handleNumericFieldChange('pages', e.target.value, (v) =>
                          setSpecs((prev) =>
                            prev.category === 'Document Print'
                              ? { ...prev, pages: v }
                              : prev,
                          ),
                        )
                      }
                      className={`${inputClass} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`${baseId}-copies`}
                      className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                    >
                      Copies
                    </label>
                    <input
                      id={`${baseId}-copies`}
                      type="number"
                      min={1}
                      value={getNumericInputValue('copies', specs.copies)}
                      onChange={(e) =>
                        handleNumericFieldChange('copies', e.target.value, (v) =>
                          setSpecs((prev) =>
                            prev.category === 'Document Print'
                              ? { ...prev, copies: v }
                              : prev,
                          ),
                        )
                      }
                      className={`${inputClass} font-mono tabular-nums`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={`${baseId}-color`}
                      className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                    >
                      Color Mode
                    </label>
                    <select
                      id={`${baseId}-color`}
                      value={specs.colorMode}
                      onChange={(e) =>
                        setSpecs({
                          ...specs,
                          colorMode: e.target.value as DocumentColorMode,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="BW">B&amp;W (₱3/page)</option>
                      <option value="COLOR">Colored (₱10/page)</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor={`${baseId}-paper`}
                      className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                    >
                      Paper Size
                    </label>
                    <select
                      id={`${baseId}-paper`}
                      value={specs.paperSize}
                      onChange={(e) =>
                        setSpecs({
                          ...specs,
                          paperSize: e.target.value as DocumentPaperSize,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="A4">A4</option>
                      <option value="SHORT">Short (Letter)</option>
                      <option value="LONG">Long (Legal)</option>
                    </select>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--ink-primary)]">
                  <input
                    type="checkbox"
                    checked={specs.duplex}
                    onChange={(e) =>
                      setSpecs({ ...specs, duplex: e.target.checked })
                    }
                    className="size-4 accent-[var(--accent-primary)]"
                  />
                  <span>Duplex (double-sided)</span>
                </label>
              </div>
            ) : null}

            {specs.category === 'Photo Batch' ? (
              <div className="space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-well)] p-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={`${baseId}-photo-size`}
                      className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                    >
                      Print Size
                    </label>
                    <select
                      id={`${baseId}-photo-size`}
                      value={specs.photoSize}
                      onChange={(e) =>
                        setSpecs({
                          ...specs,
                          photoSize: e.target.value as PhotoSize,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="1x1_ID">1x1 ID Package (8 pcs) (₱20)</option>
                      <option value="2x2_ID">2x2 ID Package (4 pcs) (₱25)</option>
                      <option value="PASSPORT">
                        Passport Size (4 pcs) (₱30)
                      </option>
                      <option value="4x6">4x6 Standard (₱15)</option>
                      <option value="5x7">5x7 Portrait (₱25)</option>
                      <option value="A4">A4 Full Photo (₱45)</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor={`${baseId}-photo-qty`}
                      className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                    >
                      Quantity
                    </label>
                    <input
                      id={`${baseId}-photo-qty`}
                      type="number"
                      min={1}
                      value={getNumericInputValue('quantity', specs.quantity)}
                      onChange={(e) =>
                        handleNumericFieldChange(
                          'quantity',
                          e.target.value,
                          (v) =>
                            setSpecs((prev) =>
                              prev.category === 'Photo Batch'
                                ? { ...prev, quantity: v }
                                : prev,
                            ),
                        )
                      }
                      className={`${inputClass} font-mono tabular-nums`}
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor={`${baseId}-photo-finish`}
                    className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                  >
                    Finish
                  </label>
                  <select
                    id={`${baseId}-photo-finish`}
                    value={specs.finish}
                    onChange={(e) =>
                      setSpecs({
                        ...specs,
                        finish: e.target.value as PhotoFinish,
                      })
                    }
                    className={inputClass}
                  >
                    <option value="GLOSSY">Glossy</option>
                    <option value="MATTE">Matte</option>
                  </select>
                </div>
              </div>
            ) : null}

            {specs.category === '3D Print' ? (
              <div className="space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-well)] p-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={`${baseId}-filament`}
                      className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                    >
                      Filament
                    </label>
                    <select
                      id={`${baseId}-filament`}
                      value={specs.material}
                      onChange={(e) =>
                        setSpecs({
                          ...specs,
                          material: e.target.value as FilamentMaterial,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="PLA">PLA (₱8/g + ₱50)</option>
                      <option value="PETG">PETG (₱10/g + ₱50)</option>
                      <option value="ABS">ABS (₱12/g + ₱50)</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor={`${baseId}-grams`}
                      className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                    >
                      Weight (g)
                    </label>
                    <input
                      id={`${baseId}-grams`}
                      type="number"
                      min={1}
                      value={getNumericInputValue(
                        'filamentGrams',
                        specs.filamentGrams,
                      )}
                      onChange={(e) =>
                        handleNumericFieldChange(
                          'filamentGrams',
                          e.target.value,
                          (v) =>
                            setSpecs((prev) =>
                              prev.category === '3D Print'
                                ? { ...prev, filamentGrams: v }
                                : prev,
                            ),
                        )
                      }
                      className={`${inputClass} font-mono tabular-nums`}
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor={`${baseId}-quality`}
                    className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                  >
                    Quality
                  </label>
                  <select
                    id={`${baseId}-quality`}
                    value={specs.quality}
                    onChange={(e) =>
                      setSpecs({
                        ...specs,
                        quality: e.target.value as PrintQuality,
                      })
                    }
                    className={inputClass}
                  >
                    <option value="DRAFT">Draft 0.28mm</option>
                    <option value="STANDARD">Standard 0.20mm</option>
                    <option value="FINE">Fine 0.12mm</option>
                  </select>
                </div>
              </div>
            ) : null}

            {specs.category === 'CNC Milling' ? (
              <div className="space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-well)] p-3.5">
                <div>
                  <label
                    htmlFor={`${baseId}-cnc-stock`}
                    className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                  >
                    Stock Material
                  </label>
                  <select
                    id={`${baseId}-cnc-stock`}
                    value={specs.stockMaterial}
                    onChange={(e) =>
                      setSpecs({
                        ...specs,
                        stockMaterial: e.target.value as CncStockMaterial,
                      })
                    }
                    className={inputClass}
                  >
                    <option value="ACRYLIC">Acrylic (₱120 base)</option>
                    <option value="PLYWOOD">Plywood (₱150 base)</option>
                    <option value="ALUMINUM">6061 Aluminum (₱280 base)</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor={`${baseId}-cnc-complexity`}
                    className="mb-1 block text-xs font-medium text-[var(--ink-primary)]"
                  >
                    Complexity
                  </label>
                  <select
                    id={`${baseId}-cnc-complexity`}
                    value={specs.complexity}
                    onChange={(e) =>
                      setSpecs({
                        ...specs,
                        complexity: e.target.value as CncComplexity,
                      })
                    }
                    className={inputClass}
                  >
                    <option value="2D_CUT">2D Profile Cut (1.0×)</option>
                    <option value="3D_RELIEF">3D Relief Milling (1.5×)</option>
                  </select>
                </div>
              </div>
            ) : null}

            <div className="space-y-1">
              <label
                htmlFor={`${baseId}-walkin-notes`}
                className="block text-xs font-medium text-[var(--ink-primary)]"
              >
                Special Instructions / Customer Notes (optional)
              </label>
              <textarea
                id={`${baseId}-walkin-notes`}
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. White background for 2x2 ID, spiral bind, 20% infill..."
                className="w-full rounded-md border border-[var(--border-control)] bg-[var(--bg-panel)] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors hover:border-[var(--border-control-hover)]"
              />
            </div>
              </>
            )}

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--ink-primary)]">
                Attach File (optional)
              </span>
              <div className="rounded-lg border border-dashed border-[var(--border-control)] bg-[var(--bg-well)] p-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={FILE_INPUT_ACCEPT}
                  aria-label="Attach walk-in job file"
                  onChange={(e) =>
                    handleFileChosen(e.target.files?.[0] ?? null)
                  }
                  className="visually-hidden"
                />

                {fileName ? (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Paperclip
                        className="size-4 shrink-0 text-[var(--brand-amber)]"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-mono text-xs font-semibold text-[var(--ink-primary)]">
                          {fileName}
                        </p>
                        {file ? (
                          <p className="text-[11px] text-[var(--ink-muted)]">
                            {formatFileSize(file.size)}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearFile}
                      aria-label="Remove walk-in attached file"
                      className="rounded border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-1 text-[var(--ink-muted)] hover:text-[var(--status-cancel-ink)]"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                      <FileUp
                        className="size-4 text-[var(--brand-amber)]"
                        aria-hidden="true"
                      />
                      <span>Optional ({guidance.acceptedFiles})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded border border-[var(--border-control)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-selected)]"
                    >
                      Choose File
                    </button>
                  </div>
                )}
              </div>
            </div>

            {activeAlert ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-[var(--border-error-strong)] bg-[var(--status-cancel-bg)] px-3 py-2 text-xs text-[var(--status-cancel-ink)]"
              >
                <AlertCircle
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 wrap-anywhere">
                  {activeAlert}
                </span>
              </div>
            ) : null}
          </div>

          <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-well)] px-5 py-3.5">
            <div className="mb-3 flex items-center justify-between gap-3 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-3.5 py-2.5">
              <div>
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                  Est. Machine Time
                </p>
                <p className="font-mono text-base font-bold tabular-nums text-[var(--ink-primary)]">
                  {isCustomQuote ? validManualDuration : estimate.burstMinutes}{' '}
                  min
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                  {isCustomQuote ? 'Quoted Price' : 'Price'}
                </p>
                <p className="font-mono text-base font-bold tabular-nums text-[var(--brand-amber)]">
                  {formatPhp(isCustomQuote ? validManualPrice : estimate.pricePhp)}
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={checkoutMutation.isPending || isCustomQuoteIncomplete}
              className="touch-target inline-flex w-full items-center justify-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {checkoutMutation.isPending ? (
                <>
                  <span
                    className="inline-flex motion-safe:animate-spin"
                    aria-hidden="true"
                  >
                    <Loader2 className="size-4" />
                  </span>
                  <span>Queueing Walk-In Job...</span>
                </>
              ) : (
                <span>Queue Walk-In Job</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
