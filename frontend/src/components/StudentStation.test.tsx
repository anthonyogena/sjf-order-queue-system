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

describe('StudentStation smart configurator, cart, claim stub, and queue board', () => {
  it('replaces inline steppers with Configure & Add, allows cart editing, submits multipart checkout, and displays claim stub + Ready for Pickup PHP price', async () => {
    const user = userEvent.setup()

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input)
        if (url.endsWith('/orders/checkout')) {
          return {
            ok: true,
            status: 201,
            statusText: 'Created',
            json: async () => ({
              batchCode: 'BATCH-105',
              customerName: 'Station Guest',
              totalPrice: 400,
              totalEstimatedMinutes: 35,
              tickets: [
                {
                  queuePosition: 1,
                  order: makeOrder({
                    id: 12,
                    customerName: 'Station Guest',
                    orderItems: ['notes.pdf (Document Print)'],
                    estimatedPrepTime: 1,
                    category: 'DOCUMENT_PRINT',
                    specsSummary: '10 pages × 1 copy · B&W · A4 · Single-sided',
                    price: 30,
                    batchCode: 'BATCH-105',
                    originalFileName: 'notes.pdf',
                    hasFile: true,
                  }),
                },
                {
                  queuePosition: 2,
                  order: makeOrder({
                    id: 13,
                    customerName: 'Station Guest',
                    orderItems: ['bracket.stl (3D Print)'],
                    estimatedPrepTime: 34,
                    category: 'THREE_D_PRINT',
                    specsSummary: 'PLA · 40g · Standard 0.20mm',
                    price: 370,
                    batchCode: 'BATCH-105',
                  }),
                },
              ],
            }),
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

    // No inline - 0 + quantity steppers or 240 min cap labels
    expect(screen.queryByRole('button', { name: /Remove one/i })).toBeNull()
    expect(screen.queryByText(/240 min cap/i)).toBeNull()

    // Ready for Pickup displays PHP price and excludes PICKED_UP orders
    expect(await screen.findByText('₱150.00')).toBeInTheDocument()
    expect(screen.queryByText('Hidden Picked Up')).toBeNull()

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

    // Re-open cart item to edit specs
    await user.click(
      screen.getByRole('button', {
        name: /Edit Standard Lab Sheet \(1–5 pages\)/i,
      }),
    )
    const editDialog = screen.getByRole('dialog')
    await user.clear(within(editDialog).getByLabelText(/Pages/i))
    await user.type(within(editDialog).getByLabelText(/Pages/i), '10')
    await user.click(
      within(editDialog).getByRole('button', { name: /Update Item/i }),
    )

    expect(screen.getAllByText('₱30.00').length).toBeGreaterThanOrEqual(1)

    // Upload a local .stl file via Custom File / Machine Job Builder
    const stlFile = new File(['solid'], 'bracket.stl', {
      type: 'application/octet-stream',
    })
    await user.upload(screen.getByLabelText(/Select local job file/i), stlFile)

    const stlDialog = screen.getByRole('dialog')
    expect(within(stlDialog).getByText('bracket.stl')).toBeInTheDocument()
    expect(
      within(stlDialog).getByLabelText(/Filament Material/i),
    ).toBeInTheDocument()
    await user.click(
      within(stlDialog).getByRole('button', { name: /Add to Checkout/i }),
    )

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

    // Digital Claim Stub modal appears with batchCode, tickets, SJF positions, and total PHP
    const stubDialog = await screen.findByRole('dialog')
    expect(
      within(stubDialog).getByText(/Digital Claim Stub Issued/i),
    ).toBeInTheDocument()
    expect(
      within(stubDialog).getAllByText('BATCH-105').length,
    ).toBeGreaterThanOrEqual(1)
    expect(within(stubDialog).getByText('Ticket #12')).toBeInTheDocument()
    expect(within(stubDialog).getByText('Ticket #13')).toBeInTheDocument()
    expect(within(stubDialog).getByText('#1 Next')).toBeInTheDocument()
    expect(within(stubDialog).getByText('₱400.00')).toBeInTheDocument()
  })
})
