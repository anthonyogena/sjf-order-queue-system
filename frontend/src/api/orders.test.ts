import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeOrder } from '../test/factories'
import {
  clearStaffSession,
  loadStaffSession,
  saveStaffSession,
} from '../utils/auth'
import {
  ApiError,
  cancelOrder,
  completeOrder,
  shouldRetryQuery,
  startOrder,
} from './orders'

afterEach(() => {
  clearStaffSession()
  vi.restoreAllMocks()
})

describe('staff-protected order mutations', () => {
  it('patches cancel, start, and complete with the staff Bearer token', async () => {
    saveStaffSession({
      token: 'demo-staff-token',
      staffId: 'TECH-01',
      role: 'STAFF',
    })
    const cancelled = makeOrder({ status: 'CANCELLED' })
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => cancelled,
    } as Response)

    await cancelOrder(12)
    await startOrder(13)
    await completeOrder(14)

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'http://localhost:8080/api/orders/12/cancel',
      expect.objectContaining({
        method: 'PATCH',
      }),
    )
    const firstHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Headers
    expect(firstHeaders.get('Authorization')).toBe('Bearer demo-staff-token')

    const secondHeaders = fetchMock.mock.calls[1]?.[1]?.headers as Headers
    expect(secondHeaders.get('Authorization')).toBe('Bearer demo-staff-token')

    const thirdHeaders = fetchMock.mock.calls[2]?.[1]?.headers as Headers
    expect(thirdHeaders.get('Authorization')).toBe('Bearer demo-staff-token')
  })

  it('clears the staff session when a protected endpoint returns 401', async () => {
    saveStaffSession({
      token: 'expired-token',
      staffId: 'TECH-01',
      role: 'STAFF',
    })
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      json: async () => ({
        status: 401,
        error: 'Unauthorized',
        message: 'Valid staff authentication token is required.',
      }),
    } as Response)

    await expect(startOrder(99)).rejects.toMatchObject({ status: 401 })
    expect(loadStaffSession()).toBeNull()
  })
})

describe('shouldRetryQuery', () => {
  it('does not retry 4xx responses such as 409 Conflict', () => {
    expect(shouldRetryQuery(0, new ApiError('bad', 400))).toBe(false)
    expect(shouldRetryQuery(0, new ApiError('conflict', 409))).toBe(false)
  })

  it('retries server and network failures once', () => {
    expect(shouldRetryQuery(0, new ApiError('boom', 500))).toBe(true)
    expect(shouldRetryQuery(1, new ApiError('boom', 500))).toBe(false)
    expect(shouldRetryQuery(0, new Error('network'))).toBe(true)
    expect(shouldRetryQuery(1, new Error('network'))).toBe(false)
  })
})
