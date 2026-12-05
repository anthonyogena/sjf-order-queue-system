export interface PrintForgeBrandProps {
  variant?: 'mark' | 'lockup'
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZE_CLASSES: Record<
  NonNullable<PrintForgeBrandProps['size']>,
  {
    img: string
    wordmark: string
    gap: string
  }
> = {
  sm: {
    img: 'h-8 w-8',
    wordmark: 'text-base sm:text-lg',
    gap: 'gap-2',
  },
  md: {
    img: 'h-10 w-10',
    wordmark: 'text-xl',
    gap: 'gap-2.5',
  },
  lg: {
    img: 'h-12 w-12',
    wordmark: 'text-2xl',
    gap: 'gap-3',
  },
}

export function PrintForgeBrand({
  variant = 'lockup',
  size = 'sm',
  className = '',
}: PrintForgeBrandProps) {
  const sizing = SIZE_CLASSES[size]

  return (
    <span className={`inline-flex items-center ${sizing.gap} ${className}`}>
      <img
        src="/printforge-mark.svg"
        alt="PrintForge"
        className={`block shrink-0 object-contain ${sizing.img}`}
      />
      {variant === 'lockup' ? (
        <span
          className={`font-bold tracking-tight leading-none ${sizing.wordmark}`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <span className="text-[#0F172A]">Print</span>
          <span className="text-[#D97706]">Forge</span>
        </span>
      ) : null}
    </span>
  )
}
