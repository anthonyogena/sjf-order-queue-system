import { AlertCircle, FileUp, SlidersHorizontal } from 'lucide-react'
import { useRef, useState } from 'react'
import { JOB_CATEGORIES, type JobCategory } from '../data/labPresets'
import {
  detectCategoryFromFilename,
  FILE_INPUT_ACCEPT,
  isAcceptedFileExtension,
} from '../utils/pricing'

interface CustomJobEntryProps {
  onOpenWithFile: (file: File, detectedCategory: JobCategory) => void
  onOpenCustomCategory: (category: JobCategory) => void
}

export function CustomJobEntry({
  onOpenWithFile,
  onOpenCustomCategory,
}: CustomJobEntryProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragActive, setIsDragActive] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)

  function handleSelectedFile(file: File | null) {
    if (!file) {
      return
    }
    if (!isAcceptedFileExtension(file.name)) {
      setFileError(
        `Unsupported file "${file.name}". Drop a .pdf, .docx, .png, .jpg, .stl, .3mf, .obj, .gcode, .dxf, or .step file.`,
      )
      return
    }
    const detected = detectCategoryFromFilename(file.name) ?? 'Document Print'
    setFileError(null)
    onOpenWithFile(file, detected)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  return (
    <section
      aria-labelledby="custom-job-heading"
      className="min-w-0 overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-well)] px-3.5 py-2">
        <div className="flex items-center gap-2">
          <FileUp
            className="size-4 text-[var(--brand-amber)]"
            aria-hidden="true"
          />
          <h2
            id="custom-job-heading"
            className="text-sm font-semibold tracking-tight text-[var(--ink-primary)] sm:text-base"
          >
            Custom File or Machine Job Builder
          </h2>
        </div>
        <span className="text-xs text-[var(--ink-muted)]">
          Auto-detects machine category &amp; specs from file extension
        </span>
      </div>

      <div className="space-y-3 p-3.5">
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragActive(true)
          }}
          onDragLeave={() => setIsDragActive(false)}
          onDrop={(e) => {
            e.preventDefault()
            setIsDragActive(false)
            handleSelectedFile(e.dataTransfer.files?.[0] ?? null)
          }}
          className={`flex flex-col items-center justify-between gap-3 rounded-lg border-2 border-dashed p-4 text-center transition-colors sm:flex-row sm:text-left ${
            isDragActive
              ? 'border-[var(--brand-amber)] bg-amber-50/70'
              : 'border-[var(--border-control)] bg-[var(--bg-well)]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={FILE_INPUT_ACCEPT}
            aria-label="Select local job file"
            onChange={(e) =>
              handleSelectedFile(e.target.files?.[0] ?? null)
            }
            className="visually-hidden"
          />

          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-[var(--mark-gold)]">
              <FileUp className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--ink-primary)] sm:text-sm">
                Drop a file here or choose from device
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                .pdf · .docx · .png · .jpg · .stl · .3mf · .gcode · .dxf
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="touch-target inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            <FileUp className="size-3.5 text-[var(--mark-gold)]" aria-hidden="true" />
            <span>Select File &amp; Configure</span>
          </button>
        </div>

        {fileError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-[var(--border-error-strong)] bg-[var(--status-cancel-bg)] px-3 py-2 text-xs text-[var(--status-cancel-ink)]"
          >
            <AlertCircle
              className="mt-0.5 size-3.5 shrink-0"
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 wrap-anywhere">{fileError}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium text-[var(--ink-muted)]">
            Or configure without a file:
          </span>
          {JOB_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => onOpenCustomCategory(category)}
              className="inline-flex items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-well)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-selected)]"
            >
              <SlidersHorizontal
                className="size-3 text-[var(--brand-amber)]"
                aria-hidden="true"
              />
              <span>{category}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
