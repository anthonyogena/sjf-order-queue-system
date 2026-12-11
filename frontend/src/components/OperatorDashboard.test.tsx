import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeOrder } from '../test/factories'
import { clearStaffSession, saveStaffSession } from '../utils/auth'
import { OperatorDashboard } from './OperatorDashboard'

function renderDashboard() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <OperatorDashboard
        staffId="TECH-01"
        onSignOut={vi.fn()}
        onNavigateKiosk={vi.fn()}
      />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  saveStaffSession({
    token: 'staff-bearer-token',
    staffId: 'TECH-01',
    role: 'STAFF',
  })
})

afterEach(() => {
  clearStaffSession()
  vi.restoreAllMocks()
})

describe('OperatorDashboard (3-column PrintForge Staff Console)', () => {
  it('renders 3 columns, KPI & Live SJF Gantt Strip, #1 NEXT badge, protected file download, and Confirm Picked Up', async () => {
    const user = userEvent.setup()

    const createObjectURLMock = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:mock-download')
    const revokeObjectURLMock = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => {})

    const queuedShort = makeOrder({
      id: 11,
      customerName: 'Ana',
      orderItems: ['handout.pdf (Document Print)'],
      category: 'DOCUMENT_PRINT',
      specsSummary: '8 pages × 1 copy · B&W · A4 · Single-sided',
      estimatedPrepTime: 1,
      price: 24,
      batchCode: 'BATCH-111',
      originalFileName: 'handout.pdf',
      hasFile: true,
      status: 'PENDING',
    })
    const queuedLong = makeOrder({
      id: 12,
      customerName: 'Ben',
      orderItems: ['bracket.stl (3D Print)'],
      category: 'THREE_D_PRINT',
      specsSummary: 'PLA · 45g · Standard 0.20mm',
      estimatedPrepTime: 45,
      price: 410,
      status: 'PENDING',
    })
    const runningOrder = makeOrder({
      id: 10,
      customerName: 'Carl',
      orderItems: ['plate.dxf (CNC Milling)'],
      category: 'CNC_MILLING',
      specsSummary: '6061 Aluminum · 2D Profile Cut',
      estimatedPrepTime: 45,
      price: 280,
      status: 'IN_PROGRESS',
      createdAt: '2026-12-05T10:00:00',
      startedAt: '2026-12-05T10:02:00',
      waitingSeconds: 120,
    })
    const readyOrder = makeOrder({
      id: 9,
      customerName: 'Maya',
      orderItems: ['thesis.pdf (Document Print)'],
      category: 'DOCUMENT_PRINT',
      specsSummary: '15 pages × 1 copy · Colored · A4 · Duplex',
      estimatedPrepTime: 1,
      price: 150,
      batchCode: 'BATCH-109',
      status: 'COMPLETED',
      createdAt: '2026-12-05T09:00:00',
      startedAt: '2026-12-05T09:02:00',
      completedAt: '2026-12-05T09:05:00',
      waitingSeconds: 120,
    })
    const archivedPickedUp = makeOrder({
      id: 7,
      customerName: 'Elena',
      orderItems: ['photos.png (Photo Batch)'],
      category: 'PHOTO_BATCH',
      specsSummary: '4x6 · 4 prints · Glossy',
      estimatedPrepTime: 3,
      price: 60,
      batchCode: 'BATCH-107',
      status: 'PICKED_UP',
      createdAt: '2026-12-05T08:00:00',
      startedAt: '2026-12-05T08:01:00',
      completedAt: '2026-12-05T08:04:00',
      pickedUpAt: '2026-12-05T08:10:00Z',
      pickedUpBy: 'TECH-01',
      waitingSeconds: 60,
    })
    const archivedCancelled = makeOrder({
      id: 6,
      customerName: 'Noah',
      orderItems: ['corrupt.stl (3D Print)'],
      category: 'THREE_D_PRINT',
      estimatedPrepTime: 30,
      price: 290,
      status: 'CANCELLED',
      cancelledBy: 'TECH-02',
    })

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input)
        if (url.endsWith('/orders/metrics')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => ({
              pendingCount: 2,
              inProgressCount: 1,
              completedCount: 1,
              pickedUpCount: 1,
              averageWaitMinutes: 2.0,
              averageTurnaroundMinutes: 5.0,
              averageWaitingTimeSeconds: 120,
              averageTurnaroundTimeSeconds: 300,
              collectedRevenuePhp: 60,
              totalRevenuePhp: 210,
            }),
          } as Response
        }
        if (url.endsWith('/orders/queue')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => [queuedShort, queuedLong],
          } as Response
        }
        if (url.includes('status=IN_PROGRESS')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => [runningOrder],
          } as Response
        }
        if (url.includes('status=COMPLETED')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => [readyOrder],
          } as Response
        }
        if (url.endsWith('/orders/archive')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => [archivedPickedUp, archivedCancelled],
          } as Response
        }
        if (url.endsWith('/orders/11/file')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            headers: new Headers({
              'Content-Disposition': 'attachment; filename="handout.pdf"',
            }),
            blob: async () => new Blob(['%PDF'], { type: 'application/pdf' }),
          } as Response
        }
        if (url.endsWith('/orders/9/pickup')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => ({
              ...readyOrder,
              status: 'PICKED_UP',
              pickedUpBy: 'TECH-01',
              pickedUpAt: '2026-12-05T10:20:00Z',
            }),
          } as Response
        }
        if (url.endsWith('/orders/checkout')) {
          return {
            ok: true,
            status: 201,
            statusText: 'Created',
            json: async () => ({
              batchCode: 'BATCH-120',
              customerName: 'Walk-In Guest',
              totalPrice: 15,
              totalEstimatedMinutes: 1,
              tickets: [],
            }),
          } as Response
        }
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          json: async () => [],
        } as Response
      })

    renderDashboard()

    // 3 columns present, permanent Manual Job Intake removed
    expect(
      screen.getByRole('heading', { name: /Queued Jobs/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /In Progress/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /Ready for Pickup/i }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Manual Job Intake/i)).toBeNull()

    // KPI strip & Gantt strip
    expect(await screen.findByText('₱60.00')).toBeInTheDocument()
    const gantt = screen.getByLabelText(/Live SJF execution order/i)
    expect(within(gantt).getByText('Active #10')).toBeInTheDocument()
    expect(within(gantt).getByText('#1 NEXT')).toBeInTheDocument()

    // Queued card #1 NEXT + protected file download
    const downloadBtn = await screen.findByRole('button', {
      name: /Download File for ticket #11/i,
    })
    await user.click(downloadBtn)

    await waitFor(() => {
      const fileCall = fetchMock.mock.calls.find(([url]) =>
        String(url).endsWith('/orders/11/file'),
      )
      expect(fileCall).toBeDefined()
      const headers = fileCall?.[1]?.headers as Headers
      expect(headers.get('Authorization')).toBe('Bearer staff-bearer-token')
    })
    expect(createObjectURLMock).toHaveBeenCalledTimes(1)
    expect(revokeObjectURLMock).toHaveBeenCalledTimes(1)

    // Ready for Pickup card shows ₱150.00 + Total Time (TAT) 05:00 + Confirm Picked Up
    const readySection = screen
      .getByRole('heading', { name: /Ready for Pickup/i })
      .closest('section')!
    expect(
      within(readySection).getAllByText('₱150.00').length,
    ).toBeGreaterThanOrEqual(1)
    expect(within(readySection).getByText('#9')).toBeInTheDocument()
    expect(within(readySection).getByText('thesis.pdf')).toBeInTheDocument()
    expect(within(readySection).getByText('Submitted (AT)')).toBeInTheDocument()
    expect(within(readySection).getByText('Est. Time (BT)')).toBeInTheDocument()
    expect(within(readySection).getByText('Wait (WT)')).toBeInTheDocument()
    expect(within(readySection).getByText('Total Time (TAT)')).toBeInTheDocument()
    expect(within(readySection).getByText('05:00')).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: /Confirm Picked Up for ticket #9/i }),
    )

    await waitFor(() => {
      const pickupCall = fetchMock.mock.calls.find(([url]) =>
        String(url).endsWith('/orders/9/pickup'),
      )
      expect(pickupCall).toBeDefined()
      expect(pickupCall?.[1]?.method).toBe('PATCH')
      const headers = pickupCall?.[1]?.headers as Headers
      expect(headers.get('Authorization')).toBe('Bearer staff-bearer-token')
    })

    // Walk-In Job Drawer renders as a centered modal with clean 2-tab mode switcher & submits multipart checkout
    await user.click(screen.getByRole('button', { name: /^Walk-In Job$/i }))
    const walkInDialog = screen.getByRole('dialog')
    expect(walkInDialog).toHaveClass('rounded-2xl')
    expect(walkInDialog.parentElement).toHaveClass(
      'items-center',
      'justify-center',
    )
    expect(
      within(walkInDialog).getByRole('heading', {
        name: /Walk-In Job Intake/i,
      }),
    ).toBeInTheDocument()
    expect(
      within(walkInDialog).getByPlaceholderText(
        'Leave blank for auto Walk-In #XXX code',
      ),
    ).toBeInTheDocument()
    expect(
      within(walkInDialog).getByRole('button', {
        name: /Standard Rate Calculator/i,
      }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      within(walkInDialog).queryByLabelText(/Quoted Price/i),
    ).toBeNull()

    await user.click(
      within(walkInDialog).getByRole('button', {
        name: /Custom Fabrication \/ Special Request/i,
      }),
    )
    // No duplicate machine buttons when Custom mode is active
    const cncButtons = within(walkInDialog).getAllByRole('button', {
      name: 'CNC Milling',
    })
    expect(cncButtons).toHaveLength(1)
    await user.click(cncButtons[0])
    expect(
      within(walkInDialog).getByText('CNC Milling · Custom Quote'),
    ).toBeInTheDocument()
    expect(
      within(walkInDialog).getByLabelText(/Est\. Machine Time \(min\)/i),
    ).toBeInTheDocument()

    // Submit is disabled until specs and quoted price (> ₱0) are filled
    const submitWalkInBtn = within(walkInDialog).getByRole('button', {
      name: /Queue Walk-In Job/i,
    })
    expect(submitWalkInBtn).toBeDisabled()

    const priceInput = within(walkInDialog).getByLabelText(/Quoted Price/i)
    expect(priceInput).toHaveAttribute('type', 'text')
    expect(priceInput).toHaveAttribute('inputmode', 'decimal')
    expect(priceInput).toHaveAttribute('placeholder', '0.00')
    expect(priceInput).toHaveValue('')

    await user.type(
      within(walkInDialog).getByLabelText(
        /Custom Specifications \/ Finishing Notes/i,
      ),
      '200x150mm matte black acrylic, chamfered edges',
    )
    await user.click(within(walkInDialog).getByRole('button', { name: '60m' }))
    await user.click(within(walkInDialog).getByRole('button', { name: '₱250' }))
    expect(priceInput).toHaveValue('250')
    expect(submitWalkInBtn).toBeEnabled()

    await user.clear(priceInput)
    await user.type(priceInput, '450')
    await user.click(submitWalkInBtn)

    await waitFor(() => {
      const checkoutCall = fetchMock.mock.calls.find(([url]) =>
        String(url).endsWith('/orders/checkout'),
      )
      expect(checkoutCall).toBeDefined()
      const body = checkoutCall?.[1]?.body as FormData
      const payload = String(body.get('payload'))
      expect(payload).toMatch(/"customerName":"Walk-In #[A-HJ-NP-Z2-9]{3}"/)
      expect(payload).toContain('"category":"CNC_MILLING"')
      expect(payload).toContain('"estimatedPrepTime":60')
      expect(payload).toContain('"price":450')
      expect(payload).toContain(
        'Custom Request · 200x150mm matte black acrylic, chamfered edges',
      )
    })

    // Pickup Archive Modal displays PICKED_UP & CANCELLED, bounded scroll wrapper + sticky header, and filters cleanly
    const archiveBtn = await screen.findByRole('button', {
      name: /Pickup Archive \(2\)/i,
    })
    await user.click(archiveBtn)
    const archiveDialog = screen.getByRole('dialog')
    const archiveTable = within(archiveDialog).getByRole('table')
    expect(archiveTable.parentElement).toHaveClass(
      'max-h-[340px]',
      'overflow-auto',
    )
    expect(archiveTable.querySelector('thead')).toHaveClass(
      'sticky',
      'top-0',
      'z-10',
      'bg-slate-50',
    )
    expect(within(archiveDialog).getByText('Elena')).toBeInTheDocument()
    expect(within(archiveDialog).getByText('Noah')).toBeInTheDocument()

    await user.click(
      within(archiveDialog).getByRole('button', { name: 'Picked Up' }),
    )
    expect(within(archiveDialog).getByText('Elena')).toBeInTheDocument()
    expect(within(archiveDialog).queryByText('Noah')).toBeNull()
  })

  it('bounds lane scroll, opens Expand modal when > 2 tickets, and lets staff cancel IN_PROGRESS jobs', async () => {
    const user = userEvent.setup()

    const pendingTickets = [
      makeOrder({ id: 21, customerName: 'Queue One', estimatedPrepTime: 1, status: 'PENDING' }),
      makeOrder({ id: 22, customerName: 'Queue Two', estimatedPrepTime: 5, status: 'PENDING' }),
      makeOrder({ id: 23, customerName: 'Queue Three', estimatedPrepTime: 12, status: 'PENDING' }),
    ]
    const activeTicket = makeOrder({
      id: 30,
      customerName: 'Running Printer Job',
      estimatedPrepTime: 25,
      status: 'IN_PROGRESS',
      startedAt: '2026-12-05T10:02:00',
    })

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = String(input)
        if (url.endsWith('/orders/queue')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => pendingTickets,
          } as Response
        }
        if (url.includes('status=IN_PROGRESS')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => [activeTicket],
          } as Response
        }
        if (url.endsWith('/orders/30/cancel') && init?.method === 'PATCH') {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => ({
              ...activeTicket,
              status: 'CANCELLED',
              cancelledBy: 'TECH-01',
            }),
          } as Response
        }
        if (url.endsWith('/orders/metrics')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => ({
              pendingCount: 3,
              inProgressCount: 1,
              completedCount: 0,
              averageWaitMinutes: 1,
              averageTurnaroundMinutes: 5,
            }),
          } as Response
        }
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          json: async () => [],
        } as Response
      })

    renderDashboard()

    const queuedSection = screen
      .getByRole('heading', { name: /Queued Jobs/i })
      .closest('section')!
    const queuedLists = await within(queuedSection).findAllByRole('list')
    const queuedList = queuedLists.find((el) => el.tagName === 'OL')
    expect(queuedList).toHaveClass(
      'max-h-[460px]',
      'overflow-y-auto',
      'space-y-3',
    )

    // Expand button appears for Queued Jobs (3 tickets), absent for In Progress (1 ticket)
    const expandQueuedBtn = await within(queuedSection).findByRole('button', {
      name: /Expand Queued Jobs/i,
    })
    expect(
      screen.queryByRole('button', { name: /Expand In Progress/i }),
    ).toBeNull()

    await user.click(expandQueuedBtn)
    const expandDialog = screen.getByRole('dialog')
    expect(
      within(expandDialog).getByRole('heading', { name: /Queued Jobs \(3\)/i }),
    ).toBeInTheDocument()
    expect(within(expandDialog).getByText('Queue Three')).toBeInTheDocument()
    expect(
      within(expandDialog).getByRole('button', { name: /Start Next Job #21/i }),
    ).toBeInTheDocument()
    await user.click(within(expandDialog).getByRole('button', { name: /Done/i }))

    // Cancel an IN_PROGRESS job with lightweight confirmation
    const inProgressSection = screen
      .getByRole('heading', { name: /In Progress/i })
      .closest('section')!
    const cancelBtn = await within(inProgressSection).findByRole('button', {
      name: /Cancel order #30/i,
    })
    await user.click(cancelBtn)
    await user.click(
      within(inProgressSection).getByRole('button', { name: /Yes, cancel/i }),
    )

    await waitFor(() => {
      const cancelCall = fetchMock.mock.calls.find(([url]) =>
        String(url).endsWith('/orders/30/cancel'),
      )
      expect(cancelCall).toBeDefined()
      expect(cancelCall?.[1]?.method).toBe('PATCH')
      const headers = cancelCall?.[1]?.headers as Headers
      expect(headers.get('Authorization')).toBe('Bearer staff-bearer-token')
    })
  })

  it('groups multi-item Ready for Pickup batches by customer, shows partial batch progress, and confirms all picked up', async () => {
    const user = userEvent.setup()

    const runningSibling = makeOrder({
      id: 43,
      customerName: 'Anton',
      batchCode: 'BATCH-102',
      orderItems: ['chassis.stl (3D Print)'],
      category: 'THREE_D_PRINT',
      estimatedPrepTime: 30,
      status: 'IN_PROGRESS',
    })
    const readyFirst = makeOrder({
      id: 41,
      customerName: 'Anton',
      batchCode: 'BATCH-102',
      orderItems: ['cover.pdf (Document Print)'],
      category: 'DOCUMENT_PRINT',
      specsSummary: '12 pages · Colored · A4',
      price: 120,
      status: 'COMPLETED',
      createdAt: '2026-12-05T09:00:00',
      completedAt: '2026-12-05T09:05:00',
    })
    const readySecond = makeOrder({
      id: 42,
      customerName: 'Anton',
      batchCode: 'BATCH-102',
      orderItems: ['id_photo.png (Photo Batch)'],
      category: 'PHOTO_BATCH',
      specsSummary: '2x2 ID Package · Glossy',
      price: 85,
      status: 'COMPLETED',
      createdAt: '2026-12-05T09:00:00',
      completedAt: '2026-12-05T09:08:00',
    })
    const readyUnquoted = makeOrder({
      id: 45,
      customerName: 'Mia',
      batchCode: 'BATCH-108',
      orderItems: ['custom_jig.step (CNC Milling)'],
      category: 'CNC_MILLING',
      specsSummary: 'Custom Request · aluminum fixture',
      price: 0,
      status: 'COMPLETED',
      createdAt: '2026-12-05T09:00:00',
      completedAt: '2026-12-05T09:02:00',
    })

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = String(input)
        if (url.endsWith('/orders/queue')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => [],
          } as Response
        }
        if (url.includes('status=IN_PROGRESS')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => [runningSibling],
          } as Response
        }
        if (url.includes('status=COMPLETED')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => [readyFirst, readySecond, readyUnquoted],
          } as Response
        }
        if (url.endsWith('/orders/41/pickup') && init?.method === 'PATCH') {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => ({ ...readyFirst, status: 'PICKED_UP' }),
          } as Response
        }
        if (url.endsWith('/orders/42/pickup') && init?.method === 'PATCH') {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => ({ ...readySecond, status: 'PICKED_UP' }),
          } as Response
        }
        if (url.endsWith('/orders/metrics')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => ({
              pendingCount: 0,
              inProgressCount: 1,
              completedCount: 2,
              averageWaitMinutes: 1,
              averageTurnaroundMinutes: 5,
            }),
          } as Response
        }
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          json: async () => [],
        } as Response
      })

    renderDashboard()

    const readySection = screen
      .getByRole('heading', { name: /Ready for Pickup/i })
      .closest('section')!

    expect(await within(readySection).findByText('Anton')).toBeInTheDocument()
    expect(within(readySection).getAllByText('BATCH-102')).toHaveLength(1)
    expect(
      within(readySection).getByText('2 of 3 items ready · 1 still running'),
    ).toBeInTheDocument()
    expect(within(readySection).getByText('₱205.00')).toBeInTheDocument()
    expect(within(readySection).getByText('#41')).toBeInTheDocument()
    expect(within(readySection).getByText('#42')).toBeInTheDocument()
    expect(within(readySection).getByText('cover.pdf')).toBeInTheDocument()
    expect(within(readySection).getByText('id_photo.png')).toBeInTheDocument()
    expect(within(readySection).getByText('₱120.00')).toBeInTheDocument()
    expect(within(readySection).getByText('₱85.00')).toBeInTheDocument()
    expect(within(readySection).getByText('Mia')).toBeInTheDocument()
    expect(within(readySection).getAllByText('TBD')).toHaveLength(2)
    expect(within(readySection).queryByText(/₱0\.00 \+ TBD/i)).toBeNull()

    const confirmAllBtn = within(readySection).getByRole('button', {
      name: /Confirm All Picked Up \(2\)/i,
    })
    await user.click(confirmAllBtn)

    await waitFor(() => {
      const pickup41 = fetchMock.mock.calls.find(([url]) =>
        String(url).endsWith('/orders/41/pickup'),
      )
      const pickup42 = fetchMock.mock.calls.find(([url]) =>
        String(url).endsWith('/orders/42/pickup'),
      )
      expect(pickup41?.[1]?.method).toBe('PATCH')
      expect(pickup42?.[1]?.method).toBe('PATCH')
      expect(
        (pickup41?.[1]?.headers as Headers | undefined)?.get('Authorization'),
      ).toBe('Bearer staff-bearer-token')
      expect(
        (pickup42?.[1]?.headers as Headers | undefined)?.get('Authorization'),
      ).toBe('Bearer staff-bearer-token')
    })
  })
})
