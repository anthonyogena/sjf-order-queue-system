import { useQuery } from '@tanstack/react-query'
import { useCallback, useRef, useState } from 'react'
import {
  downloadOrderFile,
  getApiErrorMessage,
  listOrders,
} from '../api/orders'
import {
  orderKeys,
  useCompleteOrder,
  useOrdersByStatus,
} from '../hooks/useOrders'
import type { Order } from '../types/order'
import { ErrorBanner } from './ErrorBanner'
import { OrderTicket } from './OrderTicket'

const IN_PROGRESS_SKELETON = (
  <div role="status" aria-busy="true" className="space-y-2.5">
    <span className="visually-hidden">Loading active jobs</span>
    {[0, 1].map((item) => (
      <div
        key={item}
        className="motion-safe:animate-pulse rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3"
      >
        <div className="h-3.5 w-16 rounded bg-[var(--bg-track)]" />
        <div className="mt-2 h-4 w-28 rounded bg-[var(--bg-track)]" />
        <div className="mt-1.5 h-3 w-full rounded bg-[var(--bg-track)]" />
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] pt-2">
          <div className="h-6 rounded bg-[var(--bg-track)]" />
          <div className="h-6 rounded bg-[var(--bg-track)]" />
        </div>
      </div>
    ))}
  </div>
)

export function InProgressCount() {
  const { data: count = 0 } = useQuery({
    queryKey: orderKeys.list('IN_PROGRESS'),
    queryFn: () => listOrders('IN_PROGRESS'),
    select: (orders) => orders.length,
  })

  return <>{count}</>
}

export function InProgressLane() {
  const {
    data: orders,
    isPending,
    isError: isQueryError,
  } = useOrdersByStatus('IN_PROGRESS')

  const { mutate: completeMutate } = useCompleteOrder()

  const [pendingIds, setPendingIds] = useState<Record<number, true>>({})
  const [downloadingIds, setDownloadingIds] = useState<Record<number, true>>({})
  const pendingIdsRef = useRef(new Set<number>())
  const [mutationError, setMutationError] = useState<string | null>(null)

  const handleDownloadFile = useCallback(async (order: Order) => {
    setMutationError(null)
    setDownloadingIds((prev) => ({ ...prev, [order.id]: true }))
    try {
      await downloadOrderFile(order.id, order.originalFileName)
    } catch (err) {
      setMutationError(getApiErrorMessage(err))
    } finally {
      setDownloadingIds((prev) => {
        const next = { ...prev }
        delete next[order.id]
        return next
      })
    }
  }, [])

  const handleComplete = useCallback(
    (orderId: number) => {
      if (pendingIdsRef.current.has(orderId)) {
        return
      }

      pendingIdsRef.current.add(orderId)
      setMutationError(null)
      setPendingIds((prev) => ({ ...prev, [orderId]: true }))

      completeMutate(orderId, {
        onError: (err) => {
          setMutationError(getApiErrorMessage(err))
        },
        onSettled: () => {
          pendingIdsRef.current.delete(orderId)
          setPendingIds((prev) => {
            if (!(orderId in prev)) {
              return prev
            }
            const next = { ...prev }
            delete next[orderId]
            return next
          })
        },
      })
    },
    [completeMutate],
  )

  return (
    <div className="flex flex-1 flex-col gap-3">
      {mutationError ? (
        <ErrorBanner
          message={mutationError}
          onDismiss={() => setMutationError(null)}
        />
      ) : null}

      {isPending ? (
        IN_PROGRESS_SKELETON
      ) : orders && orders.length > 0 ? (
        <ol role="list" className="m-0 list-none space-y-2.5 p-0">
          {orders.map((order) => (
            <li key={order.id}>
              <OrderTicket
                order={order}
                pendingAction={pendingIds[order.id] ? 'complete' : null}
                isDownloading={Boolean(downloadingIds[order.id])}
                onDownloadFile={(target) => {
                  void handleDownloadFile(target)
                }}
                onComplete={handleComplete}
              />
            </li>
          ))}
        </ol>
      ) : !isQueryError ? (
        <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-10 text-center text-xs text-[var(--ink-muted)]">
          Print, 3D printing, and CNC runs currently on a machine will appear
          here.
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-10 text-center text-xs text-[var(--ink-muted)]">
          Waiting for connection to restore.
        </div>
      )}
    </div>
  )
}
