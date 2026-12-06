import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CartItem } from '../utils/pricing'
import { CheckoutCartPanel } from './CheckoutCartPanel'

function makeCartItem(overrides: Partial<CartItem> & { id: string }): CartItem {
  return {
    title: `Job ${overrides.id}`,
    specs: {
      category: 'Document Print',
      pages: 5,
      copies: 1,
      colorMode: 'BW',
      paperSize: 'A4',
      duplex: false,
    },
    notes: '',
    customJob: null,
    burstMinutes: 1,
    pricePhp: 15,
    specsSummary: '5 pages × 1 copy · B&W · A4 · Single-sided',
    file: null,
    fileName: null,
    ...overrides,
  }
}

function renderPanel(
  items: CartItem[],
  handlers?: {
    onEditItem?: (item: CartItem) => void
    onRemoveItem?: (id: string) => void
  },
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <CheckoutCartPanel
        cartItems={items}
        requesterName=""
        onRequesterNameChange={vi.fn()}
        onEditItem={handlers?.onEditItem ?? vi.fn()}
        onRemoveItem={handlers?.onRemoveItem ?? vi.fn()}
        onClearCart={vi.fn()}
        onCheckoutSuccess={vi.fn()}
      />
    </QueryClientProvider>,
  )
}

describe('CheckoutCartPanel (Bounded Scroll & Expand Modal)', () => {
  it('shows singular ticket copy without Expand button for <= 3 jobs', () => {
    renderPanel([makeCartItem({ id: '1', title: 'Syllabus.pdf' })])

    expect(screen.getByText('1 job ticket')).toBeInTheDocument()
    expect(
      screen.getByPlaceholderText('e.g., Juan Dela Cruz (optional)'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        /Leave blank to auto-assign a unique Guest Claim Code \(e\.g\., Guest #7K2\)\./i,
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        /Quick prints finish early without waiting on longer 3D or CNC jobs\./i,
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Expand checkout cart/i }),
    ).toBeNull()

    const list = screen.getByRole('list', { name: /Checkout cart items/i })
    expect(list).toHaveClass('max-h-[290px]', 'overflow-y-auto')
  })

  it('shows Expand button when > 3 jobs and supports Edit specs / Remove inside Expand modal while preserving File', async () => {
    const user = userEvent.setup()
    const onEditItem = vi.fn()
    const onRemoveItem = vi.fn()
    const attachedFile = new File(['hello'], 'bracket.stl', {
      type: 'application/octet-stream',
    })

    const items = [
      makeCartItem({ id: '1', title: 'Handout 1' }),
      makeCartItem({ id: '2', title: 'Handout 2' }),
      makeCartItem({ id: '3', title: 'Handout 3' }),
      makeCartItem({
        id: '4',
        title: 'Drone Mount',
        file: attachedFile,
        fileName: 'bracket.stl',
      }),
    ]

    renderPanel(items, { onEditItem, onRemoveItem })

    expect(screen.getByText('4 separate job tickets')).toBeInTheDocument()

    const expandBtn = screen.getByRole('button', {
      name: /Expand checkout cart/i,
    })
    await user.click(expandBtn)

    const dialog = screen.getByRole('dialog')
    expect(
      within(dialog).getByRole('heading', { name: /All Cart Jobs \(4\)/i }),
    ).toBeInTheDocument()
    expect(within(dialog).getByText('bracket.stl')).toBeInTheDocument()

    await user.click(
      within(dialog).getByRole('button', { name: /Remove Handout 2/i }),
    )
    expect(onRemoveItem).toHaveBeenCalledWith('2')

    await user.click(
      within(dialog).getByRole('button', { name: /Edit Drone Mount/i }),
    )
    expect(onEditItem).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '4',
        file: attachedFile,
        fileName: 'bracket.stl',
      }),
    )
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
