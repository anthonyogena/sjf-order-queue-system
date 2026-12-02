import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeOrder } from '../test/factories'
import { ApiError, cancelOrder, shouldRetryQuery } from './orders'

afterEach(() => vi.restoreAllMocks())

describe('cancelOrder', () => {
  it('patches the PENDING order cancel endpoint', async () => {
    const cancelled = makeOrder({ status: 'CANCELLED' })
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => cancelled,
    } as Response)

    await cancelOrder(12)

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/api/orders/12/cancel',
      expect.objectContaining({ method: 'PATCH' }),
    )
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
