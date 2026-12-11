import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeOrder } from '../test/factories'
import { OrderTicket } from './OrderTicket'

describe('OrderTicket', () => {
  it('shows upfront burst and elapsed wait as mm:ss without priority scores', () => {
    render(
      <OrderTicket
        order={makeOrder({
          estimatedPrepTime: 4,
          waitingSeconds: 90,
          priorityScore: 999,
        })}
        onStart={vi.fn()}
        onCancel={vi.fn()}
      />,
    )

    expect(screen.getByText('Submitted (AT)')).toBeInTheDocument()
    expect(screen.getByText('Est. Time (BT)')).toBeInTheDocument()
    expect(screen.getByText('Wait (WT)')).toBeInTheDocument()
    expect(screen.getByText('04:00')).toBeInTheDocument()
    expect(screen.getByText('01:30')).toBeInTheDocument()
    expect(screen.queryByText('999')).toBeNull()
  })

  it('asks for confirmation before cancelling a PENDING order', async () => {
    const user = userEvent.setup()
    const onConfirmCancel = vi.fn()
    const onDismissCancel = vi.fn()

    render(
      <OrderTicket
        order={makeOrder({ id: 12 })}
        isConfirmingCancel
        onStart={vi.fn()}
        onCancel={vi.fn()}
        onConfirmCancel={onConfirmCancel}
        onDismissCancel={onDismissCancel}
      />,
    )

    expect(screen.getByText('Cancel this order?')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Start Job #12/i }),
    ).toBeNull()

    await user.click(screen.getByRole('button', { name: /Yes, cancel/i }))
    expect(onConfirmCancel).toHaveBeenCalledWith(12)

    await user.click(screen.getByRole('button', { name: /Keep order/i }))
    expect(onDismissCancel).toHaveBeenCalled()
  })
})
