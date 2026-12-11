import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeOrder } from '../test/factories'
import { StudentStation } from './StudentStation'

function renderStudentStation() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <StudentStation />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('StudentStation (Print & Fabrication Order Desk)', () => {
  it('renders inline Custom File card, supports notes + cart editing, submits multipart checkout, and highlights Your Order', async () => {
    const user = userEvent.setup()

    let queuedOrders: ReturnType<typeof makeOrder>[] = []
    let capturedGuestCode = ''

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = String(input)
        if (url.endsWith('/orders/checkout')) {
          const body = init?.body as FormData
          const payload = JSON.parse(String(body.get('payload'))) as {
            customerName: string
          }
          capturedGuestCode = payload.customerName
          expect(capturedGuestCode).toMatch(/^Guest #[A-HJ-NP-Z2-9]{3}$/)

          const ticket12 = makeOrder({
            id: 12,
            customerName: capturedGuestCode,
            orderItems: ['notes.pdf (Document Print)'],
            estimatedPrepTime: 1,
            category: 'DOCUMENT_PRINT',
            specsSummary:
              '10 pages × 1 copy · B&W · A4 · Single-sided · Note: Staple top-left',
            price: 30,
            batchCode: 'BATCH-105',
            originalFileName: 'notes.pdf',
            hasFile: true,
          })
          const ticket13 = makeOrder({
            id: 13,
            customerName: capturedGuestCode,
            orderItems: ['bracket.stl (3D Print)'],
            estimatedPrepTime: 34,
            category: 'THREE_D_PRINT',
            specsSummary: 'PLA · 45g · Standard 0.20mm',
            price: 410,
            batchCode: 'BATCH-105',
          })
          queuedOrders = [ticket12, ticket13]
          return {
            ok: true,
            status: 201,
            statusText: 'Created',
            json: async () => ({
              batchCode: 'BATCH-105',
              customerName: capturedGuestCode,
              totalPrice: 440,
              totalEstimatedMinutes: 35,
              tickets: [
                { queuePosition: 1, order: ticket12 },
                { queuePosition: 2, order: ticket13 },
              ],
            }),
          } as Response
        }
        if (url.endsWith('/orders/queue')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => queuedOrders,
          } as Response
        }
        if (url.includes('status=COMPLETED')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => [
              makeOrder({
                id: 9,
                status: 'COMPLETED',
                customerName: 'Maya',
                orderItems: ['thesis.pdf (Document Print)'],
                specsSummary: '15 pages × 1 copy · Colored · A4 · Duplex',
                price: 150,
                completedAt: '2026-12-05T10:15:00',
              }),
              makeOrder({
                id: 8,
                status: 'PICKED_UP',
                customerName: 'Hidden Picked Up',
                orderItems: ['old.pdf (Document Print)'],
                price: 50,
                completedAt: '2026-12-05T09:00:00',
              }),
            ],
          } as Response
        }
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          json: async () => [],
        } as Response
      })

    renderStudentStation()

    expect(
      screen.getByRole('heading', { name: /Print & Fabrication Order Desk/i }),
    ).toBeInTheDocument()
    // No separate bottom Custom Job Builder or inline steppers
    expect(screen.queryByText(/Custom File or Machine Job Builder/i)).toBeNull()
    expect(screen.queryByRole('button', { name: /Remove one/i })).toBeNull()
    expect(screen.queryByText(/240 min cap/i)).toBeNull()

    // Ready for Pickup displays PHP price and excludes PICKED_UP orders
    expect((await screen.findAllByText('₱150.00')).length).toBeGreaterThanOrEqual(
      1,
    )
    expect(screen.queryByText('Hidden Picked Up')).toBeNull()

    // Order Desk cards use clean 2-row Base price footers without STARTS AT/ESTIMATE labels
    expect(screen.getAllByText('Base price')).toHaveLength(6)
    expect(screen.queryByText('STARTS AT')).toBeNull()
    expect(screen.queryByText('ESTIMATE')).toBeNull()
    expect(screen.getByText('Custom Quote')).toBeInTheDocument()
    expect(
      screen.getByText('₱3/page B&W · ₱10/page Colored'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('₱10/page Colored · Single or Duplex'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Quoted by lab staff after file review'),
    ).toBeInTheDocument()

    // Configure via preset card
    await user.click(
      screen.getByRole('button', {
        name: /Configure & Add Standard Lab Sheet/i,
      }),
    )
    const dialog = screen.getByRole('dialog')
    await user.click(
      within(dialog).getByRole('button', { name: /Add to Checkout/i }),
    )

    // Re-open cart item to edit specs + add Special Instructions
    await user.click(
      screen.getByRole('button', {
        name: /Edit Standard Lab Sheet \(1–5 pages\)/i,
      }),
    )
    const editDialog = screen.getByRole('dialog')
    await user.clear(within(editDialog).getByLabelText(/Pages/i))
    await user.type(within(editDialog).getByLabelText(/Pages/i), '10')
    await user.type(
      within(editDialog).getByLabelText(/Special Instructions/i),
      'Staple top-left',
    )
    await user.click(
      within(editDialog).getByRole('button', { name: /Update Item/i }),
    )

    expect(screen.getAllByText('₱30.00').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/Note: Staple top-left/i)).toBeInTheDocument()

    // Open 6th card: Custom Fabrication / Special Request inside the service grid
    await user.click(
      screen.getByRole('button', {
        name: /Request Custom Job/i,
      }),
    )
    const customDialog = screen.getByRole('dialog')
    expect(
      within(customDialog).queryByLabelText(/Est\. Machine Duration/i),
    ).toBeNull()
    expect(
      within(customDialog).queryByLabelText(/Estimated \/ Quoted Price/i),
    ).toBeNull()
    expect(
      within(customDialog).getByText(/Quote & Duration Pending Staff Review/i),
    ).toBeInTheDocument()

    await user.type(
      within(customDialog).getByLabelText(/Job \/ Project Title/i),
      'Custom Drone Frame',
    )
    await user.type(
      within(customDialog).getByLabelText(
        /Custom Specifications, Dimensions & Finishing/i,
      ),
      '200x150mm matte black acrylic',
    )
    const stlFile = new File(['solid'], 'bracket.stl', {
      type: 'application/octet-stream',
    })
    await user.upload(
      within(customDialog).getByLabelText(/Upload job file/i),
      stlFile,
    )
    await user.click(
      within(customDialog).getByRole('button', { name: /Add to Checkout/i }),
    )

    // Cart shows pending staff review badge and "+ TBD" alongside standard line items
    const cartList = screen.getByRole('list', { name: /Checkout cart items/i })
    expect(
      within(cartList).getByText(/Quote & Duration Pending Staff Review/i),
    ).toBeInTheDocument()
    expect(
      within(cartList).getByText(/₱ TBD — Quoted by lab staff before production/i),
    ).toBeInTheDocument()
    expect(screen.getAllByText('1 min + TBD').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('₱30.00 + TBD').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('2 separate job tickets')).toBeInTheDocument()
    expect(
      screen.getByText(
        /Quick prints finish early without waiting on longer 3D or CNC jobs\./i,
      ),
    ).toBeInTheDocument()

    // Submit checkout
    await user.click(
      screen.getByRole('button', { name: /Checkout & Submit Job/i }),
    )

    await waitFor(() => {
      const checkoutCalls = fetchMock.mock.calls.filter(([url]) =>
        String(url).endsWith('/orders/checkout'),
      )
      expect(checkoutCalls).toHaveLength(1)
      const init = checkoutCalls[0]?.[1]
      expect(init?.method).toBe('POST')
      expect(init?.body).toBeInstanceOf(FormData)
    })

    // Digital Claim Stub modal appears
    const stubDialog = await screen.findByRole('dialog')
    expect(
      within(stubDialog).getByText(/Digital Claim Stub Issued/i),
    ).toBeInTheDocument()
    expect(
      within(stubDialog).getAllByText('BATCH-105').length,
    ).toBeGreaterThanOrEqual(1)
    expect(within(stubDialog).getByText('₱440.00')).toBeInTheDocument()

    expect(
      within(stubDialog).getByRole('button', { name: /Done \/ Next Customer/i }),
    ).toBeInTheDocument()
    await user.click(
      within(stubDialog).getByRole('button', { name: /Keep Tracking/i }),
    )

    // Submitted tickets are highlighted with the subtle "Your Order" badge on the live board, and no redundant Your Orders bar appears
    expect(
      (await screen.findAllByText('Your Order')).length,
    ).toBeGreaterThanOrEqual(1)
    expect(screen.queryByText(/Your Orders:/i)).toBeNull()
    expect(screen.queryByRole('button', { name: /Clear ticket list/i })).toBeNull()
    expect(capturedGuestCode).toMatch(/^Guest #[A-HJ-NP-Z2-9]{3}$/)
  })

  it('automatically prunes PICKED_UP and CANCELLED tickets from tracked localStorage', async () => {
    window.localStorage.setItem(
      'sjf-lab-submitted-tickets-v1',
      JSON.stringify([
        {
          id: 9,
          customerName: 'Guest #7K2',
          estimatedPrepTime: 2,
          submittedAt: '2026-12-05T10:00:00',
        },
        {
          id: 8,
          customerName: 'Guest #7K2',
          estimatedPrepTime: 1,
          submittedAt: '2026-12-05T09:00:00',
        },
      ]),
    )

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('status=COMPLETED')) {
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          json: async () => [
            makeOrder({
              id: 9,
              status: 'COMPLETED',
              customerName: 'Guest #7K2',
              orderItems: ['thesis.pdf (Document Print)'],
              completedAt: '2026-12-05T10:15:00',
            }),
            makeOrder({
              id: 8,
              status: 'PICKED_UP',
              customerName: 'Guest #7K2',
              orderItems: ['old.pdf (Document Print)'],
              completedAt: '2026-12-05T09:05:00',
            }),
          ],
        } as Response
      }
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => [],
      } as Response
    })

    renderStudentStation()

    expect(await screen.findByText('Your Order')).toBeInTheDocument()
    expect(screen.queryByText(/Your Orders:/i)).toBeNull()

    await waitFor(() => {
      const stored = JSON.parse(
        window.localStorage.getItem('sjf-lab-submitted-tickets-v1') ?? '[]',
      ) as Array<{ id: number }>
      expect(stored.map((t) => t.id)).toEqual([9])
    })
  })

  it('resets Your Order highlight IDs on Done / Next Customer while keeping orders in the live queue', async () => {
    const user = userEvent.setup()

    const submittedOrder = makeOrder({
      id: 25,
      customerName: 'Guest #9P4',
      orderItems: ['flyer.pdf (Document Print)'],
      estimatedPrepTime: 1,
      category: 'DOCUMENT_PRINT',
      specsSummary: '4 pages × 1 copy · B&W · A4 · Single-sided',
      price: 12,
      batchCode: 'BATCH-125',
    })
    let queuedOrders: ReturnType<typeof makeOrder>[] = []

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.endsWith('/orders/checkout')) {
        queuedOrders = [submittedOrder]
        return {
          ok: true,
          status: 201,
          statusText: 'Created',
          json: async () => ({
            batchCode: 'BATCH-125',
            customerName: 'Guest #9P4',
            totalPrice: 12,
            totalEstimatedMinutes: 1,
            tickets: [{ queuePosition: 1, order: submittedOrder }],
          }),
        } as Response
      }
      if (url.endsWith('/orders/queue')) {
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          json: async () => queuedOrders,
        } as Response
      }
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => [],
      } as Response
    })

    renderStudentStation()

    await user.click(
      screen.getByRole('button', {
        name: /Configure & Add Standard Lab Sheet/i,
      }),
    )
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: /Add to Checkout/i,
      }),
    )
    await user.click(
      screen.getByRole('button', { name: /Checkout & Submit Job/i }),
    )

    const stubDialog = await screen.findByRole('dialog')
    await user.click(
      within(stubDialog).getByRole('button', { name: /Done \/ Next Customer/i }),
    )

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await screen.findByText('Guest #9P4')).toBeInTheDocument()
    expect(screen.queryByText('Your Order')).toBeNull()
    expect(
      window.localStorage.getItem('sjf-lab-submitted-tickets-v1'),
    ).toBeNull()
  })

  it('orders Live Order Queue columns Queued Next -> In Progress -> Ready for Pickup with bounded scroll and Expand modal', async () => {
    const user = userEvent.setup()

    const queuedTickets = [
      makeOrder({ id: 31, customerName: 'Guest #1A1', estimatedPrepTime: 1 }),
      makeOrder({ id: 32, customerName: 'Guest #2B2', estimatedPrepTime: 4 }),
      makeOrder({ id: 33, customerName: 'Guest #3C3', estimatedPrepTime: 10 }),
    ]
    const activeTicket = makeOrder({
      id: 34,
      customerName: 'Guest #4D4',
      status: 'IN_PROGRESS',
      estimatedPrepTime: 15,
    })

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.endsWith('/orders/queue')) {
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          json: async () => queuedTickets,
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
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => [],
      } as Response
    })

    renderStudentStation()

    const liveSection = screen
      .getByRole('heading', { name: /Live Order Queue/i })
      .closest('section')!

    const columnHeadings = within(liveSection)
      .getAllByRole('heading', { level: 3 })
      .map((el) => el.textContent)
    expect(columnHeadings).toEqual([
      'Queued Next',
      'In Progress on Machines',
      'Ready for Pickup',
    ])

    const expandQueuedBtn = await within(liveSection).findByRole('button', {
      name: /Expand Queued Next/i,
    })
    expect(
      within(liveSection).queryByRole('button', {
        name: /Expand In Progress on Machines/i,
      }),
    ).toBeNull()

    const lists = within(liveSection).getAllByRole('list')
    expect(lists[0]).toHaveClass(
      'max-h-[420px]',
      'overflow-y-auto',
      'space-y-3',
      'min-h-0',
    )

    await user.click(expandQueuedBtn)
    const expandDialog = screen.getByRole('dialog')
    expect(
      within(expandDialog).getByRole('heading', {
        name: /Queued Next \(3\)/i,
      }),
    ).toBeInTheDocument()
    expect(within(expandDialog).getByText('Guest #3C3')).toBeInTheDocument()

    await user.click(within(expandDialog).getByRole('button', { name: /Done/i }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('groups Ready for Pickup tickets by customer and batch with partial-batch status and combined Total Due', async () => {
    window.localStorage.setItem(
      'sjf-lab-submitted-tickets-v1',
      JSON.stringify([
        {
          id: 41,
          customerName: 'Guest #QA5',
          estimatedPrepTime: 2,
          submittedAt: '2026-12-05T10:00:00',
        },
      ]),
    )

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.endsWith('/orders/queue')) {
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          json: async () => [
            makeOrder({
              id: 43,
              customerName: 'Guest #QA5',
              batchCode: 'BATCH-111',
              orderItems: ['bracket.stl (3D Print)'],
              category: 'THREE_D_PRINT',
              status: 'PENDING',
              estimatedPrepTime: 25,
            }),
          ],
        } as Response
      }
      if (url.includes('status=COMPLETED')) {
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          json: async () => [
            makeOrder({
              id: 41,
              customerName: 'Guest #QA5',
              batchCode: 'BATCH-111',
              orderItems: ['notes.pdf (Document Print)'],
              category: 'DOCUMENT_PRINT',
              price: 110,
              status: 'COMPLETED',
              completedAt: '2026-12-05T10:05:00',
            }),
            makeOrder({
              id: 42,
              customerName: 'Guest #QA5',
              batchCode: 'BATCH-111',
              orderItems: ['portrait.png (Photo Batch)'],
              category: 'PHOTO_BATCH',
              price: 120,
              status: 'COMPLETED',
              completedAt: '2026-12-05T10:08:00',
            }),
            makeOrder({
              id: 44,
              customerName: 'Mia',
              batchCode: 'BATCH-115',
              orderItems: ['drone_frame.step (CNC Milling)'],
              category: 'CNC_MILLING',
              specsSummary: 'Custom Request · 200x150mm matte black acrylic',
              price: 0,
              status: 'COMPLETED',
              completedAt: '2026-12-05T10:01:00',
            }),
          ],
        } as Response
      }
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => [],
      } as Response
    })

    renderStudentStation()

    const liveSection = screen
      .getByRole('heading', { name: /Live Order Queue/i })
      .closest('section')!
    const readyCol = within(liveSection)
      .getByRole('heading', { name: /Ready for Pickup/i })
      .closest('.rounded-lg') as HTMLElement

    expect(
      await within(readyCol).findByText('Guest #QA5'),
    ).toBeInTheDocument()
    expect(within(readyCol).getByText('Your Order')).toBeInTheDocument()
    expect(within(readyCol).getByText('BATCH-111')).toBeInTheDocument()
    expect(
      within(readyCol).getByText('2 of 3 items ready · 1 still running'),
    ).toBeInTheDocument()
    expect(within(readyCol).getByText('₱230.00')).toBeInTheDocument()
    expect(within(readyCol).getByText('#41')).toBeInTheDocument()
    expect(within(readyCol).getByText('#42')).toBeInTheDocument()
    expect(within(readyCol).getByText('notes.pdf')).toBeInTheDocument()
    expect(within(readyCol).getByText('portrait.png')).toBeInTheDocument()
    expect(
      within(readyCol).queryByText('notes.pdf (Document Print)'),
    ).toBeNull()
    expect(within(readyCol).getByText('₱110.00')).toBeInTheDocument()
    expect(within(readyCol).getByText('₱120.00')).toBeInTheDocument()

    // Fully unquoted group displays clean TBD (never ₱0.00 + TBD or ₱ TBD)
    expect(within(readyCol).getByText('Mia')).toBeInTheDocument()
    expect(within(readyCol).getAllByText('TBD')).toHaveLength(2)
    expect(within(readyCol).queryByText(/₱0\.00 \+ TBD/i)).toBeNull()
    expect(within(readyCol).queryByText(/₱ TBD/i)).toBeNull()
  })
})
