import type { Order } from '../types/order'
import { formatPhp } from './formatters'

export interface PickupOrderGroup {
  key: string
  customerName: string
  batchCode: string | null
  orders: Order[]
  totalDuePhp: number
  hasPendingQuote: boolean
  remainingInBatch: number
  totalInBatch: number
  latestCompletedAt: string | null
}

function parseTimestamp(iso: string | null | undefined): number {
  if (!iso) {
    return Number.NEGATIVE_INFINITY
  }
  const ms = Date.parse(iso)
  return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms
}

export function isUnquotedOrder(order: Order): boolean {
  return (
    typeof order.price !== 'number' ||
    !Number.isFinite(order.price) ||
    order.price <= 0
  )
}

/**
 * Groups Ready for Pickup (`COMPLETED`) orders by batchCode + customerName
 * so multi-item customer checkouts roll up into one pickup group without
 * colliding across distinct customers or unbatched standalone orders.
 */
export function groupPickupOrders(
  completedOrders: readonly Order[],
  activeSiblingOrders: readonly Order[] = [],
): PickupOrderGroup[] {
  const bucketMap = new Map<
    string,
    {
      key: string
      customerName: string
      normalizedCustomer: string
      batchCode: string | null
      orders: Order[]
    }
  >()

  for (const order of completedOrders) {
    if (order.status !== 'COMPLETED') {
      continue
    }

    const displayCustomer = order.customerName.trim() || 'Guest'
    const normalizedCustomer = displayCustomer.toLowerCase()
    const batchCode = order.batchCode?.trim() || null
    const key = `${batchCode ?? `single-${order.id}`}::${normalizedCustomer}`

    const existing = bucketMap.get(key)
    if (existing) {
      existing.orders.push(order)
    } else {
      bucketMap.set(key, {
        key,
        customerName: displayCustomer,
        normalizedCustomer,
        batchCode,
        orders: [order],
      })
    }
  }

  const groups: PickupOrderGroup[] = []

  for (const bucket of bucketMap.values()) {
    const orders = [...bucket.orders].sort((a, b) => a.id - b.id)

    const rawTotal = orders.reduce((sum, order) => {
      const price =
        typeof order.price === 'number' &&
        Number.isFinite(order.price) &&
        order.price > 0
          ? order.price
          : 0
      return sum + price
    }, 0)
    const totalDuePhp = Math.round(rawTotal * 100) / 100
    const hasPendingQuote = orders.some(isUnquotedOrder)

    const remainingInBatch = bucket.batchCode
      ? activeSiblingOrders.filter((sibling) => {
          if (
            sibling.status !== 'PENDING' &&
            sibling.status !== 'IN_PROGRESS'
          ) {
            return false
          }
          const siblingBatch = sibling.batchCode?.trim() || null
          const siblingCustomer = (sibling.customerName.trim() || 'Guest').toLowerCase()
          return (
            siblingBatch === bucket.batchCode &&
            siblingCustomer === bucket.normalizedCustomer
          )
        }).length
      : 0

    let latestCompletedAt: string | null = null
    let latestMs = Number.NEGATIVE_INFINITY
    for (const order of orders) {
      const candidate = order.completedAt ?? order.createdAt
      const ms = parseTimestamp(candidate)
      if (ms > latestMs) {
        latestMs = ms
        latestCompletedAt = candidate
      }
    }

    groups.push({
      key: bucket.key,
      customerName: bucket.customerName,
      batchCode: bucket.batchCode,
      orders,
      totalDuePhp,
      hasPendingQuote,
      remainingInBatch,
      totalInBatch: orders.length + remainingInBatch,
      latestCompletedAt,
    })
  }

  return groups.sort((a, b) => {
    const aTime = parseTimestamp(a.latestCompletedAt)
    const bTime = parseTimestamp(b.latestCompletedAt)
    if (aTime !== bTime) {
      return bTime - aTime
    }
    const aMaxId = Math.max(...a.orders.map((o) => o.id))
    const bMaxId = Math.max(...b.orders.map((o) => o.id))
    return bMaxId - aMaxId
  })
}

export function formatPickupGroupTotalDue(group: PickupOrderGroup): string {
  if (group.hasPendingQuote && group.totalDuePhp <= 0) {
    return 'TBD'
  }
  if (group.hasPendingQuote && group.totalDuePhp > 0) {
    return `${formatPhp(group.totalDuePhp)} + TBD`
  }
  return formatPhp(group.totalDuePhp)
}

export function formatPickupGroupCountLabel(group: PickupOrderGroup): string {
  if (group.remainingInBatch > 0) {
    return `${group.orders.length} of ${group.totalInBatch} items ready · ${group.remainingInBatch} still running`
  }
  return `${group.orders.length} ${group.orders.length === 1 ? 'item' : 'items'} ready`
}

const TRAILING_CATEGORY_SUFFIX =
  /\s*\((Document Print|Photo Batch|3D Print|CNC Milling|Custom Spec)\)\s*$/i

export function stripTrailingCategorySuffix(title: string): string {
  const cleaned = title.replace(TRAILING_CATEGORY_SUFFIX, '').trim()
  return cleaned || title.trim()
}
