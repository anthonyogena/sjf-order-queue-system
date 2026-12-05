import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PrintForgeBrand } from './PrintForgeBrand'

describe('PrintForgeBrand', () => {
  it('renders /printforge-mark.svg directly with the two-tone PrintForge wordmark for lockup', () => {
    const { container } = render(<PrintForgeBrand variant="lockup" />)

    const img = screen.getByAltText('PrintForge')
    expect(img).toHaveAttribute('src', '/printforge-mark.svg')
    expect(container.querySelector('svg')).toBeNull()
    expect(screen.getByText('Print')).toBeInTheDocument()
    expect(screen.getByText('Forge')).toBeInTheDocument()
  })

  it('renders only /printforge-mark.svg without the wordmark when variant is mark', () => {
    const { container } = render(<PrintForgeBrand variant="mark" />)

    const img = screen.getByAltText('PrintForge')
    expect(img).toHaveAttribute('src', '/printforge-mark.svg')
    expect(container.querySelector('svg')).toBeNull()
    expect(screen.queryByText('Print')).toBeNull()
    expect(screen.queryByText('Forge')).toBeNull()
  })
})
