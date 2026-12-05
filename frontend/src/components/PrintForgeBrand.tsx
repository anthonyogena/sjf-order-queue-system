import { useState } from 'react'

export interface PrintForgeBrandProps {
  variant?: 'mark' | 'lockup'
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZE_CLASSES: Record<
  NonNullable<PrintForgeBrandProps['size']>,
  {
    imgMark: string
    imgLockup: string
    svg: string
    wordmark: string
    gap: string
  }
> = {
  sm: {
    imgMark: 'h-7 w-7',
    imgLockup: 'h-8 w-auto',
    svg: 'size-7',
    wordmark: 'text-base sm:text-lg',
    gap: 'gap-2',
  },
  md: {
    imgMark: 'h-9 w-9',
    imgLockup: 'h-10 w-auto',
    svg: 'size-9',
    wordmark: 'text-xl',
    gap: 'gap-2.5',
  },
  lg: {
    imgMark: 'h-12 w-12',
    imgLockup: 'h-12 w-auto',
    svg: 'size-11',
    wordmark: 'text-2xl',
    gap: 'gap-3',
  },
}

function PrintForgeFallbackMark({ className }: { className: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="36" height="36" rx="8" fill="#0F172A" />
      <path d="M13 6h10v4.5l-3 4h-4l-3-4V6Z" fill="#F8FAFC" />
      <path d="M16 14.5h4L18 19l-2-4.5Z" fill="#D97706" />
      <circle cx="18" cy="21.5" r="1.4" fill="#D97706" />
      <path d="M7.5 24.5h21l-2.25 3.5H9.75L7.5 24.5Z" fill="#F8FAFC" />
      <rect x="8.5" y="29" width="19" height="2.25" rx="1" fill="#D97706" />
    </svg>
  )
}

export function PrintForgeBrand({
  variant = 'lockup',
  size = 'sm',
  className = '',
}: PrintForgeBrandProps) {
  const src = variant === 'mark' ? '/printforge-mark.svg' : '/printforge-logo.svg'
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const showFallback = failedSrc === src
  const sizing = SIZE_CLASSES[size]

  if (!showFallback) {
    return (
      <span className={`inline-flex items-center ${className}`}>
        <img
          src={src}
          alt="PrintForge"
          onError={() => setFailedSrc(src)}
          className={`block shrink-0 object-contain ${
            variant === 'mark' ? sizing.imgMark : sizing.imgLockup
          }`}
        />
      </span>
    )
  }

  return (
    <span className={`inline-flex items-center ${sizing.gap} ${className}`}>
      <PrintForgeFallbackMark className={`shrink-0 ${sizing.svg}`} />
      {variant === 'lockup' ? (
        <span
          className={`font-bold tracking-tight leading-none ${sizing.wordmark}`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <span className="text-[#0F172A]">Print</span>
          <span className="text-[#D97706]">Forge</span>
        </span>
      ) : (
        <span className="visually-hidden">PrintForge</span>
      )}
    </span>
  )
}
