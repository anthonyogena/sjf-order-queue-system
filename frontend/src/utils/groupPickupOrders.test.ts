import { describe, expect, it } from 'vitest'
import { makeOrder } from '../test/factories'
import {
  formatPickupGroupCountLabel,
  formatPickupGroupTotalDue,
  groupPickupOrders,
  stripTrailingCategorySuffix,
} from './groupPickupOrders'

describe('groupPickupOrders', () => {
  it('groups multi-item COMPLETED orders by batchCode and customerName and sums totalDuePhp', () => {
    const first = makeOrder({
      id: 12,
      customerName: 'Anton',
      batchCode: 'BATCH-102',
      status: 'COMPLETED',
      price: 120.5,
      completedAt: '2026-12-05T10:05:00',
    })
    const second = makeOrder({
      id: 14,
      customerName: 'Anton',
      batchCode: 'BATCH-102',
      status: 'COMPLETED',
      price: 84.5,
      completedAt: '2026-12-05T10:10:00',
    })

    const groups = groupPickupOrders([second, first])

    expect(groups).toHaveLength(1)
    expect(groups[0]?.customerName).toBe('Anton')
    expect(groups[0]?.batchCode).toBe('BATCH-102')
    expect(groups[0]?.orders.map((o) => o.id)).toEqual([12, 14])
    expect(groups[0]?.totalDuePhp).toBe(205)
    expect(groups[0]?.remainingInBatch).toBe(0)
    expect(groups[0]?.totalInBatch).toBe(2)
    expect(formatPickupGroupCountLabel(groups[0]!)).toBe('2 items ready')
  })

  it('keeps different batches, null-batch orders, and distinct customers separated', () => {
    const orders = [
      makeOrder({
        id: 1,
        customerName: 'Alex',
        batchCode: null,
        status: 'COMPLETED',
        price: 30,
        completedAt: '2026-12-05T09:00:00',
      }),
      makeOrder({
        id: 2,
        customerName: 'Alex',
        batchCode: null,
        status: 'COMPLETED',
        price: 45,
        completedAt: '2026-12-05T09:05:00',
      }),
      makeOrder({
        id: 3,
        customerName: 'Alex',
        batchCode: 'BATCH-200',
        status: 'COMPLETED',
        price: 100,
        completedAt: '2026-12-05T09:10:00',
      }),
      makeOrder({
        id: 4,
        customerName: 'Alex Rivera',
        batchCode: 'BATCH-201',
        status: 'COMPLETED',
        price: 150,
        completedAt: '2026-12-05T09:15:00',
      }),
    ]

    const groups = groupPickupOrders(orders)

    expect(groups).toHaveLength(4)
    expect(groups.map((g) => g.orders[0]?.id)).toEqual([4, 3, 2, 1])
  })

  it('detects remaining PENDING and IN_PROGRESS sibling items in the same batch', () => {
    const readyA = makeOrder({
      id: 21,
      customerName: 'Guest #QA5',
      batchCode: 'BATCH-111',
      status: 'COMPLETED',
      price: 110,
      completedAt: '2026-12-05T10:01:00',
    })
    const readyB = makeOrder({
      id: 22,
      customerName: 'Guest #QA5',
      batchCode: 'BATCH-111',
      status: 'COMPLETED',
      price: 120,
      completedAt: '2026-12-05T10:04:00',
    })
    const siblings = [
      makeOrder({
        id: 23,
        customerName: 'Guest #QA5',
        batchCode: 'BATCH-111',
        status: 'IN_PROGRESS',
      }),
      makeOrder({
        id: 24,
        customerName: 'Guest #QA5',
        batchCode: 'BATCH-111',
        status: 'PICKED_UP',
      }),
      makeOrder({
        id: 25,
        customerName: 'Other Customer',
        batchCode: 'BATCH-999',
        status: 'PENDING',
      }),
    ]

    const groups = groupPickupOrders([readyA, readyB], siblings)

    expect(groups).toHaveLength(1)
    expect(groups[0]?.remainingInBatch).toBe(1)
    expect(groups[0]?.totalInBatch).toBe(3)
    expect(groups[0]?.totalDuePhp).toBe(230)
    expect(formatPickupGroupCountLabel(groups[0]!)).toBe(
      '2 of 3 items ready · 1 still running',
    )
  })

  it('flags hasPendingQuote and formats TBD totals cleanly for unquoted vs mixed groups', () => {
    const unquotedCustom = makeOrder({
      id: 31,
      customerName: 'Mia',
      batchCode: 'BATCH-300',
      status: 'COMPLETED',
      specsSummary: 'Custom Request · 200x150mm acrylic cover',
      price: 0,
      completedAt: '2026-12-05T11:00:00',
    })
    const quotedSibling = makeOrder({
      id: 32,
      customerName: 'Noah',
      batchCode: 'BATCH-301',
      status: 'COMPLETED',
      price: 150,
      completedAt: '2026-12-05T11:05:00',
    })
    const unquotedSibling = makeOrder({
      id: 33,
      customerName: 'Noah',
      batchCode: 'BATCH-301',
      status: 'COMPLETED',
      specsSummary: 'Custom Request · laser engraving',
      price: null,
      completedAt: '2026-12-05T11:06:00',
    })

    const groups = groupPickupOrders([
      unquotedCustom,
      quotedSibling,
      unquotedSibling,
    ])

    expect(groups).toHaveLength(2)
    expect(groups[0]?.customerName).toBe('Noah')
    expect(groups[0]?.hasPendingQuote).toBe(true)
    expect(groups[0]?.totalDuePhp).toBe(150)
    expect(formatPickupGroupTotalDue(groups[0]!)).toBe('₱150.00 + TBD')

    expect(groups[1]?.customerName).toBe('Mia')
    expect(groups[1]?.hasPendingQuote).toBe(true)
    expect(groups[1]?.totalDuePhp).toBe(0)
    expect(formatPickupGroupTotalDue(groups[1]!)).toBe('TBD')
  })

  it('strips redundant trailing category suffixes from item titles', () => {
    expect(stripTrailingCategorySuffix('thesis.pdf (Document Print)')).toBe(
      'thesis.pdf',
    )
    expect(stripTrailingCategorySuffix('bracket.dxf (CNC Milling)')).toBe(
      'bracket.dxf',
    )
    expect(stripTrailingCategorySuffix('chassis.stl (3D Print)')).toBe(
      'chassis.stl',
    )
    expect(stripTrailingCategorySuffix('portrait.png (Photo Batch)')).toBe(
      'portrait.png',
    )
    expect(stripTrailingCategorySuffix('Custom Drone Frame')).toBe(
      'Custom Drone Frame',
    )
  })
})
