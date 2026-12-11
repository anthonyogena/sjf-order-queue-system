import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeOrder } from '../test/factories'
import { clearStaffSession, saveStaffSession } from '../utils/auth'
import { QuotePriceControl } from './QuoteEditor'

function renderQuoteControl() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <QuotePriceControl
        order={makeOrder({
          id: 42,
          status: 'PENDING',
          price: 0,
          estimatedPrepTime: 45,
          specsSummary: 'Custom Request · 200x150mm acrylic',
        })}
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

describe('QuotePriceControl', () => {
  it('opens the quote modal from an amber Set Quote button and PATCHes price + burst time', async () => {
    const user = userEvent.setup()
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        if (String(input).endsWith('/orders/42/quote')) {
          return {
            ok: true,
            status: 200,
            statusText: 'OK',
            json: async () => ({
              ...makeOrder({ id: 42 }),
              price: 350.5,
              estimatedPrepTime: 30,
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

    renderQuoteControl()

    const openButton = screen.getByRole('button', {
      name: /Set quote for ticket #42/i,
    })
    expect(openButton).toHaveTextContent('Set Quote')
    expect(openButton.className).toContain('bg-amber-50')

    await user.click(openButton)

    expect(
      screen.getByRole('dialog', { name: /Custom Quote · Ticket #42/i }),
    ).toBeInTheDocument()

    await user.type(
      screen.getByLabelText(/Quoted Price \(₱\)/i),
      '350.50',
    )
    const burstInput = screen.getByLabelText(/Est\. Machine Time \(min\)/i)
    await user.clear(burstInput)
    await user.type(burstInput, '30')
    await user.click(screen.getByRole('button', { name: /Save Quote/i }))

    await waitFor(() => {
      const quoteCall = fetchMock.mock.calls.find(([url]) =>
        String(url).endsWith('/orders/42/quote'),
      )
      expect(quoteCall).toBeDefined()
      expect(quoteCall?.[1]?.method).toBe('PATCH')
      const headers = quoteCall?.[1]?.headers as Headers
      expect(headers.get('Authorization')).toBe('Bearer staff-bearer-token')
      expect(JSON.parse(String(quoteCall?.[1]?.body))).toEqual({
        quotedPricePhp: 350.5,
        burstTimeMinutes: 30,
      })
    })

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })
})
