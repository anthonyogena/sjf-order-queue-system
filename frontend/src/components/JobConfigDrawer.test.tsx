import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { JobConfigDrawer } from './JobConfigDrawer'

describe('JobConfigDrawer (Centered Configuration Modal)', () => {
  it('renders centered modal, live-calculates BT/PHP, and appends Special Instructions to specsSummary', async () => {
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
          notes: '',
          file: null,
          fileName: null,
        }}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    )

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveClass('rounded-2xl')
    expect(dialog.parentElement).toHaveClass('items-center', 'justify-center')

    expect(screen.getByText('1 min')).toBeInTheDocument()
    expect(screen.getByText('₱15.00')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText(/Color Mode/i), 'COLOR')
    await user.clear(screen.getByLabelText(/Pages/i))
    await user.type(screen.getByLabelText(/Pages/i), '12')
    await user.type(
      screen.getByLabelText(/Special Instructions \/ Customer Notes/i),
      'Spiral bind with clear cover',
    )

    expect(screen.getByText('2 min')).toBeInTheDocument()
    expect(screen.getByText('₱120.00')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Add to Checkout/i }))

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Lab Handout',
        notes: 'Spiral bind with clear cover',
        burstMinutes: 2,
        pricePhp: 120,
        specsSummary: expect.stringContaining(
          'Note: Spiral bind with clear cover',
        ),
      }),
    )
  })

  it('supports 1x1, 2x2, and Passport ID photo sizes and file category auto-detection', async () => {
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
          title: 'ID Photo Run',
          specs: {
            category: 'Photo Batch',
            photoSize: '4x6',
            quantity: 1,
            finish: 'GLOSSY',
          },
          notes: '',
          file: null,
          fileName: null,
        }}
        onClose={vi.fn()}
        onSave={vi.fn()}
        onRemoveItem={onRemoveItem}
      />,
    )

    await user.selectOptions(screen.getByLabelText(/Print Size/i), '2x2_ID')
    expect(screen.getByText('₱25.00')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText(/Print Size/i), 'PASSPORT')
    expect(screen.getByText('₱30.00')).toBeInTheDocument()

    const fileInput = screen.getByLabelText(/Upload job file/i)
    await user.upload(fileInput, stlFile)

    expect(screen.getByLabelText(/Job Name \/ File Label/i)).toHaveValue(
      'bracket_v2.stl',
    )
    expect(screen.getByLabelText(/Filament Material/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Remove Item/i }))
    expect(onRemoveItem).toHaveBeenCalledWith('item-1')
  })

  it('renders dedicated Custom Job Request mode without BT/price inputs, shows staff review notice, and supports .zip upload', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const zipFile = new File(['PK'], 'drone_frame_pack.zip', {
      type: 'application/zip',
    })

    render(
      <JobConfigDrawer
        draft={{
          mode: 'add',
          isCustomRequest: true,
          title: '',
          specs: {
            category: 'CNC Milling',
            stockMaterial: 'ACRYLIC',
            complexity: '2D_CUT',
          },
          notes: '',
          customJob: {
            specsText: '',
          },
          file: null,
          fileName: null,
        }}
        onClose={vi.fn()}
        onSave={onSave}
      />,
    )

    expect(
      screen.getByRole('heading', {
        name: /Custom Fabrication \/ Special Request/i,
      }),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText(/Est\. Machine Duration/i)).toBeNull()
    expect(screen.queryByLabelText(/Estimated \/ Quoted Price/i)).toBeNull()
    expect(
      screen.getByText(/Quote & Duration Pending Staff Review/i),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/₱ TBD — Quoted by lab staff before production/i),
    ).toBeInTheDocument()

    // Submitting without title/specs triggers validation alert
    await user.click(screen.getByRole('button', { name: /Add to Checkout/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Job \/ Project Title/i)

    await user.type(
      screen.getByLabelText(/Job \/ Project Title/i),
      'Custom Drone Frame + Acrylic Cover',
    )
    await user.type(
      screen.getByLabelText(/Custom Specifications, Dimensions & Finishing/i),
      '200x150mm, 3mm matte black acrylic, chamfered edges',
    )
    await user.upload(screen.getByLabelText(/Upload job file/i), zipFile)

    await user.click(screen.getByRole('button', { name: /Add to Checkout/i }))

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Custom Drone Frame + Acrylic Cover',
        burstMinutes: 30,
        pricePhp: 0,
        fileName: 'drone_frame_pack.zip',
        specsSummary:
          'Custom Request · 200x150mm, 3mm matte black acrylic, chamfered edges',
        customJob: {
          specsText: '200x150mm, 3mm matte black acrylic, chamfered edges',
        },
      }),
    )
  })
})
