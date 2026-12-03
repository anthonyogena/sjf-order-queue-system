import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeOrder } from '../test/factories'
import { PosOrderForm } from './PosOrderForm'

function renderForm() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <PosOrderForm />
    </QueryClientProvider>,
  )
}

afterEach(() => vi.restoreAllMocks())

describe('PosOrderForm', () => {
  it('defaults a blank requester to Station Guest', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 201,
      statusText: 'Created',
      json: async () => makeOrder({ customerName: 'Station Guest' }),
    } as Response)

    renderForm()
    await user.type(
      screen.getByLabelText(/Job Items \/ Filenames/i),
      'lab_report_2p.pdf (Document Print)',
    )
    await user.type(screen.getByLabelText(/Est. Duration/i), '4')
    await user.click(screen.getByRole('button', { name: /Queue Lab Job/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/api/orders',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          customerName: 'Station Guest',
          orderItems: ['lab_report_2p.pdf (Document Print)'],
          estimatedPrepTime: 4,
        }),
      }),
    )
    expect(await screen.findByText(/queued for Station Guest/i)).toBeInTheDocument()
  })
})
