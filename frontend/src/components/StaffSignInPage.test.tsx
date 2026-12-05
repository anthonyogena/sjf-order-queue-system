import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StaffSignInPage } from './StaffSignInPage'

afterEach(() => vi.restoreAllMocks())

describe('StaffSignInPage', () => {
  it('autofills demo credentials and submits to /api/auth/staff/login', async () => {
    const user = userEvent.setup()
    const onAuthenticated = vi.fn()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => ({
        token: 'signed.token.value',
        staffId: 'TECH-01',
        role: 'STAFF',
      }),
    } as Response)

    render(
      <StaffSignInPage
        onAuthenticated={onAuthenticated}
        onBackToKiosk={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: /Demo Credentials/i }))

    expect(screen.getByLabelText(/Staff ID/i)).toHaveValue('TECH-01')
    expect(screen.getByLabelText(/Passcode/i)).toHaveValue(
      'printforge-staff-2026',
    )

    await user.click(
      screen.getByRole('button', { name: /Sign In to Staff Console/i }),
    )

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/api/auth/staff/login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          staffId: 'TECH-01',
          passcode: 'printforge-staff-2026',
        }),
      }),
    )
    expect(onAuthenticated).toHaveBeenCalledWith({
      token: 'signed.token.value',
      staffId: 'TECH-01',
      role: 'STAFF',
    })
  })

  it('displays an alert when login returns 401 Unauthorized', async () => {
    const user = userEvent.setup()
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      json: async () => ({
        status: 401,
        error: 'Unauthorized',
        message: 'Invalid staff ID or passcode.',
      }),
    } as Response)

    render(
      <StaffSignInPage onAuthenticated={vi.fn()} onBackToKiosk={vi.fn()} />,
    )

    await user.type(screen.getByLabelText(/Staff ID/i), 'TECH-01')
    await user.type(screen.getByLabelText(/Passcode/i), 'wrong')
    await user.click(
      screen.getByRole('button', { name: /Sign In to Staff Console/i }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Staff authentication required or expired/i,
    )
  })
})
