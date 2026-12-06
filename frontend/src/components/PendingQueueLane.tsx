import { useQuery } from '@tanstack/react-query'
import { useCallback, useRef, useState } from 'react'
import {
  downloadOrderFile,
  getApiErrorMessage,
  getOrderQueue,
} from '../api/orders'
import {
  orderKeys,
  useCancelOrder,
  usePendingQueue,
  useStartOrder,
} from '../hooks/useOrders'
import type { Order } from '../types/order'
import { ErrorBanner } from './ErrorBanner'
import { LaneExpandModal } from './LaneExpandModal'
import { OrderTicket, type OrderTicketPendingAction } from './OrderTicket'

const PENDING_SKELETON = (
  <div role="status" aria-busy="true" className="space-y-2.5">
    <span className="visually-hidden">Loading queued jobs</span>
    {[0, 1, 2].map((item) => (
      <div
        key={item}
        className="motion-safe:animate-pulse rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-3"
      >
        <div className="h-3.5 w-16 rounded bg-[var(--bg-track)]" />
        <div className="mt-2 h-4 w-32 rounded bg-[var(--bg-track)]" />
        <div className="mt-1.5 h-3 w-full rounded bg-[var(--bg-track)]" />
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--border-hairline)] pt-2">
          <div className="h-6 rounded bg-[var(--bg-track)]" />
          <div className="h-6 rounded bg-[var(--bg-track)]" />
        </div>
      </div>
    ))}
  </div>
)

export function PendingQueueCount() {
  const { data: count = 0 } = useQuery({
    queryKey: orderKeys.queue(),
    queryFn: getOrderQueue,
    select: (orders) => orders.length,
  })

  return <>{count}</>
}

interface PendingQueueLaneProps {
  isExpanded?: boolean
  onCloseExpand?: () => void
}

export function PendingQueueLane({
  isExpanded = false,
  onCloseExpand,
}: PendingQueueLaneProps = {}) {
  const { data: orders, isPending, isError: isQueryError } = usePendingQueue()
  const { mutate: startMutate } = useStartOrder()
  const { mutate: cancelMutate } = useCancelOrder()

  const [pendingActions, setPendingActions] = useState<
    Record<number, OrderTicketPendingAction>
  >({})
  const [downloadingIds, setDownloadingIds] = useState<Record<number, true>>({})
  const pendingIdsRef = useRef(new Set<number>())
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [confirmOutOfOrderId, setConfirmOutOfOrderId] = useState<number | null>(
    null,
  )
  const [confirmingCancelId, setConfirmingCancelId] = useState<number | null>(
    null,
  )
  const [isInteracting, setIsInteracting] = useState(false)
  const [frozenOrders, setFrozenOrders] = useState<Order[] | null>(null)

  const executeStart = useCallback(
    (orderId: number) => {
      if (pendingIdsRef.current.has(orderId)) {
        return
      }

      pendingIdsRef.current.add(orderId)
      setMutationError(null)
      setConfirmOutOfOrderId(null)
      setFrozenOrders(null)
      setPendingActions((prev) => ({ ...prev, [orderId]: 'start' }))

      startMutate(orderId, {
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
    [startMutate],
  )

  const executeCancel = useCallback(
    (orderId: number) => {
      if (pendingIdsRef.current.has(orderId)) {
        return
      }

      pendingIdsRef.current.add(orderId)
      setMutationError(null)
      setConfirmingCancelId(null)
      setConfirmOutOfOrderId(null)
      setFrozenOrders(null)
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

  const visibleOrders = frozenOrders ?? orders
  const isOrderPaused = frozenOrders !== null && orders !== undefined

  const handleRequestStart = useCallback(
    (orderId: number) => {
      setConfirmingCancelId(null)
      const list = frozenOrders ?? orders ?? []
      const idx = list.findIndex((o) => o.id === orderId)
      if (idx > 0) {
        setFrozenOrders(list)
        setConfirmOutOfOrderId(orderId)
        return
      }
      executeStart(orderId)
    },
    [executeStart, frozenOrders, orders],
  )

  const handleRequestCancel = useCallback((orderId: number) => {
    setConfirmOutOfOrderId(null)
    setConfirmingCancelId(orderId)
  }, [])

  const handleDismissCancel = useCallback(() => {
    setConfirmingCancelId(null)
    if (!isInteracting) {
      setFrozenOrders(null)
    }
  }, [isInteracting])

  const handleCancelConfirm = useCallback(() => {
    setConfirmOutOfOrderId(null)
    if (!isInteracting) {
      setFrozenOrders(null)
    }
  }, [isInteracting])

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

  const handleMouseEnter = useCallback(() => {
    setIsInteracting(true)
    if (orders && frozenOrders === null) {
      setFrozenOrders(orders)
    }
  }, [frozenOrders, orders])

  const handleMouseLeave = useCallback(() => {
    setIsInteracting(false)
    if (confirmOutOfOrderId === null && confirmingCancelId === null) {
      setFrozenOrders(null)
    }
  }, [confirmOutOfOrderId, confirmingCancelId])

  const handleFocusCapture = useCallback(() => {
    setIsInteracting(true)
    if (orders && frozenOrders === null) {
      setFrozenOrders(orders)
    }
  }, [frozenOrders, orders])

  const handleBlurCapture = useCallback(
    (event: React.FocusEvent<HTMLOListElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        setIsInteracting(false)
        if (confirmOutOfOrderId === null && confirmingCancelId === null) {
          setFrozenOrders(null)
        }
      }
    },
    [confirmOutOfOrderId, confirmingCancelId],
  )

  function renderOrderList(list: Order[], inModal: boolean) {
    return (
      <ol
        role="list"
        onMouseEnter={inModal ? undefined : handleMouseEnter}
        onMouseLeave={inModal ? undefined : handleMouseLeave}
        onFocusCapture={inModal ? undefined : handleFocusCapture}
        onBlurCapture={inModal ? undefined : handleBlurCapture}
        className={
          inModal
            ? 'm-0 list-none space-y-3 p-0'
            : 'm-0 max-h-[460px] list-none space-y-3 overflow-y-auto p-0 pr-1'
        }
      >
        {list.map((order, index) => (
          <li key={inModal ? `expanded-${order.id}` : order.id}>
            <OrderTicket
              order={order}
              queueRank={index + 1}
              pendingAction={pendingActions[order.id] ?? null}
              isDownloading={Boolean(downloadingIds[order.id])}
              confirmingOutOfOrder={confirmOutOfOrderId === order.id}
              isConfirmingCancel={confirmingCancelId === order.id}
              onDownloadFile={(target) => {
                void handleDownloadFile(target)
              }}
              onStart={handleRequestStart}
              onConfirmOutOfOrder={executeStart}
              onCancelOutOfOrder={handleCancelConfirm}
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

      {isOrderPaused ? (
        <p className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] text-[var(--ink-muted)]">
          Queue re-ordering paused while inspecting tickets.
        </p>
      ) : null}

      {isPending ? (
        PENDING_SKELETON
      ) : visibleOrders && visibleOrders.length > 0 ? (
        renderOrderList(visibleOrders, false)
      ) : !isQueryError ? (
        <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-10 text-center text-xs text-[var(--ink-muted)]">
          No jobs in the waiting queue. Student print, 3D printing, and CNC
          submissions appear here ordered by shortest estimated duration.
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-10 text-center text-xs text-[var(--ink-muted)]">
          Waiting for connection to restore.
        </div>
      )}

      {isExpanded &&
      onCloseExpand &&
      visibleOrders &&
      visibleOrders.length > 0 ? (
        <LaneExpandModal
          title="Queued Jobs"
          count={visibleOrders.length}
          onClose={onCloseExpand}
        >
          {renderOrderList(visibleOrders, true)}
        </LaneExpandModal>
      ) : null}
    </div>
  )
}
