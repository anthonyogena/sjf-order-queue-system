import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { clearStaffSession } from './utils/auth'

function renderApp(initialPath = '/') {
  window.history.replaceState(null, '', initialPath)
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  clearStaffSession()
  window.localStorage.clear()
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input)
    if (url.endsWith('/auth/staff/login')) {
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ({
          token: 'staff-jwt-token',
          staffId: 'TECH-01',
          role: 'STAFF',
        }),
      } as Response
    }
    if (url.endsWith('/orders/metrics')) {
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ({
          pendingCount: 0,
          inProgressCount: 0,
          completedCount: 0,
          averageWaitMinutes: 0,
          averageTurnaroundMinutes: 0,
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
})

afterEach(() => {
  clearStaffSession()
  vi.restoreAllMocks()
})

describe('App routing, branding, and staff auth', () => {
  it('renders PrintForge Order Desk without 240 min cap or inline SJF subtitle and navigates to /how-it-works', async () => {
    const user = userEvent.setup()
    renderApp('/')

    expect(
      screen.getByRole('heading', { name: /Print & Fabrication Order Desk/i }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/240 min cap/i)).toBeNull()
    expect(screen.queryByText(/0 \/ 240 min/i)).toBeNull()
    expect(
      screen.queryByText(
        /Pure SJF: shortest estimated duration runs first; ties break by arrival time/i,
      ),
    ).toBeNull()
    expect(screen.queryByText(/Technician Dashboard/i)).toBeNull()
    expect(screen.getByRole('link', { name: /Staff Sign In/i })).toBeInTheDocument()

    await user.click(
      screen.getByRole('link', { name: /How Queue Order Works/i }),
    )

    expect(window.location.pathname).toBe('/how-it-works')
    expect(screen.getByText(/CUSTOMER GUIDE/i)).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: /How to Order & Pick Up at PrintForge/i,
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: /HOW YOUR ORDER MOVES THROUGH THE SHOP/i,
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: /SUPPORTED FILES, MACHINE TIMES & PRICING/i,
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: /Reading Your Ticket Numbers/i,
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Submitted (AT)')).toBeInTheDocument()
    expect(screen.getByText('Total Time (TAT)')).toBeInTheDocument()
    expect(screen.getByText('Custom Spec')).toBeInTheDocument()
    expect(screen.getByText('Custom Quote')).toBeInTheDocument()
    expect(screen.getByText('Black & White')).toBeInTheDocument()
    expect(screen.getByText('₱3 / page')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: /Back to Order Desk/i }),
    )
    expect(window.location.pathname).toBe('/')
  })

  it('redirects /operator to /staff, gates behind Staff Sign In, and shows Staff ID + Sign Out after login', async () => {
    const user = userEvent.setup()
    renderApp('/operator')

    await waitFor(() => expect(window.location.pathname).toBe('/staff'))
    expect(
      screen.getByRole('heading', { name: /Staff Sign In/i }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Demo Credentials/i }))
    await user.click(
      screen.getByRole('button', { name: /Sign In to Staff Console/i }),
    )

    expect(
      await screen.findByRole('heading', { name: /PrintForge Staff Console/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('TECH-01')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Sign Out/i }))
    expect(window.location.pathname).toBe('/')
    expect(screen.getByRole('link', { name: /Staff Sign In/i })).toBeInTheDocument()
  })
})
