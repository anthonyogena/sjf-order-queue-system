import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { JobConfigDrawer } from './JobConfigDrawer'

describe('JobConfigDrawer', () => {
  it('live-calculates BT and PHP price when document specs change and saves the item', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()

    render(
      <JobConfigDrawer
        draft={{
          mode: 'add',
          title: 'Lab Handout',
          specs: {
            category: 'Document Print',
            pages: 5,
            copies: 1,
            colorMode: 'BW',
            paperSize: 'A4',
            duplex: false,
          },
          file: null,
          fileName: null,
        }}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    )

    expect(screen.getByText('1 min')).toBeInTheDocument()
    expect(screen.getByText('₱15.00')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText(/Color Mode/i), 'COLOR')
    await user.clear(screen.getByLabelText(/Pages/i))
    await user.type(screen.getByLabelText(/Pages/i), '12')

    expect(screen.getByText('2 min')).toBeInTheDocument()
    expect(screen.getByText('₱120.00')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Add to Checkout/i }))

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Lab Handout',
        burstMinutes: 2,
        pricePhp: 120,
      }),
    )
  })

  it('auto-detects category and title when attaching a file and supports edit/remove mode', async () => {
    const user = userEvent.setup()
    const onRemoveItem = vi.fn()
    const stlFile = new File(['solid'], 'bracket_v2.stl', {
      type: 'application/octet-stream',
    })

    render(
      <JobConfigDrawer
        draft={{
          mode: 'edit',
          editingItemId: 'item-1',
          title: 'Old Label',
          specs: {
            category: 'Document Print',
            pages: 5,
            copies: 1,
            colorMode: 'BW',
            paperSize: 'A4',
            duplex: false,
          },
          file: null,
          fileName: null,
        }}
        onClose={vi.fn()}
        onSave={vi.fn()}
        onRemoveItem={onRemoveItem}
      />,
    )

    const fileInput = screen.getByLabelText(/Upload job file/i)
    await user.upload(fileInput, stlFile)

    expect(screen.getByLabelText(/Job Name \/ File Label/i)).toHaveValue(
      'bracket_v2.stl',
    )
    expect(screen.getByLabelText(/Filament Material/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Remove Item/i }))
    expect(onRemoveItem).toHaveBeenCalledWith('item-1')
  })
})
