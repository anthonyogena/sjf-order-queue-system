import type { ApiJobCategory } from '../types/order'

export type JobCategory =
  | 'Document Print'
  | 'Photo Batch'
  | '3D Print'
  | 'CNC Milling'

export type DocumentColorMode = 'BW' | 'COLOR'
export type DocumentPaperSize = 'A4' | 'SHORT' | 'LONG'
export type PhotoSize = '4x6' | '5x7' | 'A4'
export type PhotoFinish = 'GLOSSY' | 'MATTE'
export type FilamentMaterial = 'PLA' | 'PETG' | 'ABS'
export type PrintQuality = 'DRAFT' | 'STANDARD' | 'FINE'
export type CncStockMaterial = 'ACRYLIC' | 'PLYWOOD' | 'ALUMINUM'
export type CncComplexity = '2D_CUT' | '3D_RELIEF'

export interface DocumentPrintSpecs {
  category: 'Document Print'
  pages: number
  copies: number
  colorMode: DocumentColorMode
  paperSize: DocumentPaperSize
  duplex: boolean
}

export interface PhotoBatchSpecs {
  category: 'Photo Batch'
  photoSize: PhotoSize
  quantity: number
  finish: PhotoFinish
}

export interface Print3DSpecs {
  category: '3D Print'
  material: FilamentMaterial
  filamentGrams: number
  quality: PrintQuality
}

export interface CncMillingSpecs {
  category: 'CNC Milling'
  stockMaterial: CncStockMaterial
  complexity: CncComplexity
}

export type JobSpecs =
  | DocumentPrintSpecs
  | PhotoBatchSpecs
  | Print3DSpecs
  | CncMillingSpecs

export interface JobEstimate {
  burstMinutes: number
  pricePhp: number
  specsSummary: string
}

export interface CartItem {
  id: string
  title: string
  specs: JobSpecs
  burstMinutes: number
  pricePhp: number
  specsSummary: string
  file: File | null
  fileName: string | null
}

export const ACCEPTED_FILE_EXTENSIONS = [
  '.pdf',
  '.docx',
  '.png',
  '.jpg',
  '.jpeg',
  '.stl',
  '.3mf',
  '.obj',
  '.gcode',
  '.dxf',
  '.step',
] as const

export const FILE_INPUT_ACCEPT = ACCEPTED_FILE_EXTENSIONS.join(',')

const EXTENSION_CATEGORY_MAP: Record<string, JobCategory> = {
  '.pdf': 'Document Print',
  '.docx': 'Document Print',
  '.png': 'Photo Batch',
  '.jpg': 'Photo Batch',
  '.jpeg': 'Photo Batch',
  '.stl': '3D Print',
  '.3mf': '3D Print',
  '.obj': '3D Print',
  '.gcode': 'CNC Milling',
  '.dxf': 'CNC Milling',
  '.step': 'CNC Milling',
}

const CATEGORY_TO_API: Record<JobCategory, ApiJobCategory> = {
  'Document Print': 'DOCUMENT_PRINT',
  'Photo Batch': 'PHOTO_BATCH',
  '3D Print': 'THREE_D_PRINT',
  'CNC Milling': 'CNC_MILLING',
}

const API_TO_CATEGORY: Record<ApiJobCategory, JobCategory> = {
  DOCUMENT_PRINT: 'Document Print',
  PHOTO_BATCH: 'Photo Batch',
  THREE_D_PRINT: '3D Print',
  CNC_MILLING: 'CNC Milling',
}

export function toApiCategory(category: JobCategory): ApiJobCategory {
  return CATEGORY_TO_API[category]
}

export function fromApiCategory(
  category: ApiJobCategory | null | undefined,
): JobCategory | null {
  return category ? (API_TO_CATEGORY[category] ?? null) : null
}

export function extractFileExtension(filename: string): string {
  const trimmed = filename.trim().toLowerCase()
  const dotIdx = trimmed.lastIndexOf('.')
  if (dotIdx <= 0 || dotIdx === trimmed.length - 1) {
    return ''
  }
  return trimmed.slice(dotIdx)
}

export function isAcceptedFileExtension(filename: string): boolean {
  const ext = extractFileExtension(filename)
  return ext.length > 0 && ext in EXTENSION_CATEGORY_MAP
}

export function detectCategoryFromFilename(
  filename: string,
): JobCategory | null {
  const ext = extractFileExtension(filename)
  return EXTENSION_CATEGORY_MAP[ext] ?? null
}

export function getDefaultSpecsForCategory(category: JobCategory): JobSpecs {
  switch (category) {
    case 'Document Print':
      return {
        category: 'Document Print',
        pages: 5,
        copies: 1,
        colorMode: 'BW',
        paperSize: 'A4',
        duplex: false,
      }
    case 'Photo Batch':
      return {
        category: 'Photo Batch',
        photoSize: '4x6',
        quantity: 4,
        finish: 'GLOSSY',
      }
    case '3D Print':
      return {
        category: '3D Print',
        material: 'PLA',
        filamentGrams: 45,
        quality: 'STANDARD',
      }
    case 'CNC Milling':
      return {
        category: 'CNC Milling',
        stockMaterial: 'ALUMINUM',
        complexity: '3D_RELIEF',
      }
  }
}

const QUALITY_LABELS: Record<PrintQuality, string> = {
  DRAFT: 'Draft 0.28mm',
  STANDARD: 'Standard 0.20mm',
  FINE: 'Fine 0.12mm',
}

const CNC_STOCK_LABELS: Record<CncStockMaterial, string> = {
  ACRYLIC: 'Acrylic',
  PLYWOOD: 'Plywood',
  ALUMINUM: '6061 Aluminum',
}

const CNC_COMPLEXITY_LABELS: Record<CncComplexity, string> = {
  '2D_CUT': '2D Profile Cut',
  '3D_RELIEF': '3D Relief Milling',
}

const PAPER_SIZE_LABELS: Record<DocumentPaperSize, string> = {
  A4: 'A4',
  SHORT: 'Short',
  LONG: 'Long',
}

function clampPositiveInt(value: number, fallback: number): number {
  if (!Number.isFinite(value)) {
    return fallback
  }
  return Math.max(1, Math.round(value))
}

export function calculateJobEstimate(specs: JobSpecs): JobEstimate {
  switch (specs.category) {
    case 'Document Print': {
      const pages = clampPositiveInt(specs.pages, 1)
      const copies = clampPositiveInt(specs.copies, 1)
      const totalPages = pages * copies
      const divisor = specs.duplex ? 16 : 10
      const burstMinutes = Math.max(1, Math.ceil(totalPages / divisor))
      const ratePerPage = specs.colorMode === 'COLOR' ? 10 : 3
      const pricePhp = ratePerPage * totalPages
      const colorLabel = specs.colorMode === 'COLOR' ? 'Colored' : 'B&W'
      const duplexLabel = specs.duplex ? 'Duplex' : 'Single-sided'
      const pageWord = pages === 1 ? 'page' : 'pages'
      const copyWord = copies === 1 ? 'copy' : 'copies'
      return {
        burstMinutes,
        pricePhp,
        specsSummary: `${pages} ${pageWord} × ${copies} ${copyWord} · ${colorLabel} · ${PAPER_SIZE_LABELS[specs.paperSize]} · ${duplexLabel}`,
      }
    }

    case 'Photo Batch': {
      const quantity = clampPositiveInt(specs.quantity, 1)
      const perPrintMin = specs.photoSize === 'A4' ? 1.5 : 0.75
      const burstMinutes = Math.max(1, Math.ceil(quantity * perPrintMin))
      const unitPrice =
        specs.photoSize === '4x6' ? 15 : specs.photoSize === '5x7' ? 25 : 45
      const pricePhp = quantity * unitPrice
      const finishLabel = specs.finish === 'GLOSSY' ? 'Glossy' : 'Matte'
      const printWord = quantity === 1 ? 'print' : 'prints'
      return {
        burstMinutes,
        pricePhp,
        specsSummary: `${specs.photoSize} · ${quantity} ${printWord} · ${finishLabel}`,
      }
    }

    case '3D Print': {
      const grams = clampPositiveInt(specs.filamentGrams, 1)
      const qualityFactor =
        specs.quality === 'FINE' ? 1.4 : specs.quality === 'DRAFT' ? 0.7 : 1.0
      const burstMinutes = Math.max(5, Math.ceil(grams * qualityFactor))
      const ratePerGram =
        specs.material === 'PLA' ? 8 : specs.material === 'PETG' ? 10 : 12
      const pricePhp = 50 + grams * ratePerGram
      return {
        burstMinutes,
        pricePhp,
        specsSummary: `${specs.material} · ${grams}g · ${QUALITY_LABELS[specs.quality]}`,
      }
    }

    case 'CNC Milling': {
      const burstMinutes =
        specs.stockMaterial === 'ALUMINUM'
          ? specs.complexity === '3D_RELIEF'
            ? 90
            : 45
          : specs.complexity === '3D_RELIEF'
            ? 50
            : 25
      const basePrice =
        specs.stockMaterial === 'ACRYLIC'
          ? 120
          : specs.stockMaterial === 'PLYWOOD'
            ? 150
            : 280
      const multiplier = specs.complexity === '3D_RELIEF' ? 1.5 : 1.0
      const pricePhp = Math.round(basePrice * multiplier)
      return {
        burstMinutes,
        pricePhp,
        specsSummary: `${CNC_STOCK_LABELS[specs.stockMaterial]} · ${CNC_COMPLEXITY_LABELS[specs.complexity]}`,
      }
    }
  }
}
