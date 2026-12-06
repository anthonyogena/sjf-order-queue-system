import { useQuery } from '@tanstack/react-query'
import { useCallback, useRef, useState } from 'react'
import {
  downloadOrderFile,
  getApiErrorMessage,
  listOrders,
} from '../api/orders'
import {
  orderKeys,
  useCancelOrder,
  useCompleteOrder,
  useOrdersByStatus,
} from '../hooks/useOrders'
import type { Order } from '../types/order'
import { ErrorBanner } from './ErrorBanner'
import { LaneExpandModal } from './LaneExpandModal'
import { OrderTicket, type OrderTicketPendingAction } from './OrderTicket'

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

interface InProgressLaneProps {
  isExpanded?: boolean
  onCloseExpand?: () => void
}

export function InProgressLane({
  isExpanded = false,
  onCloseExpand,
}: InProgressLaneProps = {}) {
  const {
    data: orders,
    isPending,
    isError: isQueryError,
  } = useOrdersByStatus('IN_PROGRESS')

  const { mutate: completeMutate } = useCompleteOrder()
  const { mutate: cancelMutate } = useCancelOrder()

  const [pendingActions, setPendingActions] = useState<
    Record<number, OrderTicketPendingAction>
  >({})
  const [downloadingIds, setDownloadingIds] = useState<Record<number, true>>({})
  const [confirmingCancelId, setConfirmingCancelId] = useState<number | null>(
    null,
  )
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
      setConfirmingCancelId(null)
      setPendingActions((prev) => ({ ...prev, [orderId]: 'complete' }))

      completeMutate(orderId, {
        onError: (err) => {
          setMutationError(getApiErrorMessage(err))
        },
        onSettled: () => {
          pendingIdsRef.current.delete(orderId)
          setPendingActions((prev) => {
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

  const handleRequestCancel = useCallback((orderId: number) => {
    setConfirmingCancelId(orderId)
  }, [])

  const handleDismissCancel = useCallback(() => {
    setConfirmingCancelId(null)
  }, [])

  const executeCancel = useCallback(
    (orderId: number) => {
      if (pendingIdsRef.current.has(orderId)) {
        return
      }

      pendingIdsRef.current.add(orderId)
      setMutationError(null)
      setConfirmingCancelId(null)
      setPendingActions((prev) => ({ ...prev, [orderId]: 'cancel' }))

      cancelMutate(orderId, {
        onError: (err) => {
          setMutationError(getApiErrorMessage(err))
        },
        onSettled: () => {
          pendingIdsRef.current.delete(orderId)
          setPendingActions((prev) => {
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
    [cancelMutate],
  )

  function renderOrderList(list: Order[], inModal: boolean) {
    return (
      <ol
        role="list"
        className={
          inModal
            ? 'm-0 list-none space-y-3 p-0'
            : 'm-0 max-h-[460px] list-none space-y-3 overflow-y-auto p-0 pr-1'
        }
      >
        {list.map((order) => (
          <li key={inModal ? `expanded-${order.id}` : order.id}>
            <OrderTicket
              order={order}
              pendingAction={pendingActions[order.id] ?? null}
              isDownloading={Boolean(downloadingIds[order.id])}
              isConfirmingCancel={confirmingCancelId === order.id}
              onDownloadFile={(target) => {
                void handleDownloadFile(target)
              }}
              onComplete={handleComplete}
              onCancel={handleRequestCancel}
              onConfirmCancel={executeCancel}
              onDismissCancel={handleDismissCancel}
            />
          </li>
        ))}
      </ol>
    )
  }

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
        renderOrderList(orders, false)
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

      {isExpanded && onCloseExpand && orders && orders.length > 0 ? (
        <LaneExpandModal
          title="In Progress"
          count={orders.length}
          onClose={onCloseExpand}
        >
          {renderOrderList(orders, true)}
        </LaneExpandModal>
      ) : null}
    </div>
  )
}
