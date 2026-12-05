import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PrintForgeBrand } from './PrintForgeBrand'

describe('PrintForgeBrand', () => {
  it('renders /printforge-logo.svg for lockup and /printforge-mark.svg for mark', () => {
    const { rerender } = render(<PrintForgeBrand variant="lockup" />)
    expect(screen.getByAltText('PrintForge')).toHaveAttribute(
      'src',
      '/printforge-logo.svg',
    )

    rerender(<PrintForgeBrand variant="mark" />)
    expect(screen.getByAltText('PrintForge')).toHaveAttribute(
      'src',
      '/printforge-mark.svg',
    )
  })

  it('falls back cleanly to inline geometric SVG and two-tone wordmark on image error', () => {
    const { container } = render(<PrintForgeBrand variant="lockup" />)

    const img = screen.getByAltText('PrintForge')
    fireEvent.error(img)

    expect(screen.queryByRole('img')).toBeNull()
    expect(container.querySelector('svg')).not.toBeNull()
    expect(screen.getByText('Print')).toBeInTheDocument()
    expect(screen.getByText('Forge')).toBeInTheDocument()
  })

  it('falls back to inline mark only when variant is mark', () => {
    const { container } = render(<PrintForgeBrand variant="mark" />)

    fireEvent.error(screen.getByAltText('PrintForge'))

    expect(container.querySelector('svg')).not.toBeNull()
    expect(screen.getByText('PrintForge')).toHaveClass('visually-hidden')
  })
})
