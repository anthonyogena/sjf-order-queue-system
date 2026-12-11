import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeOrder } from '../test/factories'
import { clearStaffSession, saveStaffSession } from '../utils/auth'
import { CompletedLane } from './CompletedLane'
import { PickupArchiveModal } from './PickupArchiveModal'

function renderWithQueryClient(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

const failedPickupOrder = makeOrder({
  id: 5,
  customerName: 'Unclaimed Student',
  status: 'FAILED_PICKUP',
  price: 100,
  completedAt: '2026-12-05T09:05:00',
  failedPickupAt: '2026-12-05T10:00:00Z',
  failedPickupBy: 'TECH-09',
})

const pickedUpOrder = makeOrder({
  id: 6,
  customerName: 'Collected Student',
  status: 'PICKED_UP',
  price: 150,
  pickedUpAt: '2026-12-05T09:30:00Z',
  pickedUpBy: 'TECH-01',
})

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

describe('Failed Pickup', () => {
  it('confirms before PATCHing a COMPLETED order to failed pickup', async () => {
    const user = userEvent.setup()
    const readyOrder = makeOrder({
      id: 9,
      customerName: 'Maya',
      status: 'COMPLETED',
      price: 150,
      completedAt: '2026-12-05T09:05:00',
    })

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = String(input)
        if (url.includes('status=COMPLETED')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => [readyOrder],
          } as Response
        }
        if (url.endsWith('/orders/9/failed-pickup')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => ({
              ...readyOrder,
              status: 'FAILED_PICKUP',
              failedPickupBy: 'TECH-01',
              failedPickupAt: '2026-12-05T10:20:00Z',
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

    renderWithQueryClient(<CompletedLane />)

    await user.click(
      await screen.findByRole('button', {
        name: /Failed Pickup for ticket #9/i,
      }),
    )
    expect(
      screen.getByText(/Mark ticket #9 as uncollected\?/i),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: /Confirm Failed Pickup/i }),
    )

    await waitFor(() => {
      const failedPickupCall = fetchMock.mock.calls.find(([url]) =>
        String(url).endsWith('/orders/9/failed-pickup'),
      )
      expect(failedPickupCall).toBeDefined()
      expect(failedPickupCall?.[1]?.method).toBe('PATCH')
      const headers = failedPickupCall?.[1]?.headers as Headers
      expect(headers.get('Authorization')).toBe('Bearer staff-bearer-token')
    })
  })

  it('renders a red FAILED_PICKUP pill, uncollected price, and filter in the archive', async () => {
    const user = userEvent.setup()
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => ({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => [failedPickupOrder, pickedUpOrder],
    }) as Response)

    renderWithQueryClient(<PickupArchiveModal onClose={vi.fn()} />)

    const pill = await screen.findByText('FAILED_PICKUP')
    expect(pill.className).toContain('text-[var(--status-cancel-ink)]')
    expect(screen.getByText('Uncollected')).toBeInTheDocument()
    const failedPrice = screen.getByText('₱100.00')
    expect(failedPrice.className).toContain('line-through')

    await user.click(
      screen.getByRole('button', { name: 'Failed Pickup' }),
    )
    expect(screen.getByText('Unclaimed Student')).toBeInTheDocument()
    expect(screen.queryByText('Collected Student')).toBeNull()
  })
})
