import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MetricsHeader } from './MetricsHeader'

vi.mock('../hooks/useOrders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../hooks/useOrders')>()
  return {
    ...actual,
    useQueueMetrics: () => ({
      data: {
        pendingCount: 1,
        inProgressCount: 2,
        completedCount: 3,
        averageWaitMinutes: 2.38,
        averageTurnaroundMinutes: 6.5,
      },
      dataUpdatedAt: Date.now(),
    }),
  }
})

describe('MetricsHeader', () => {
  it('renders average wait and turnaround as mm:ss', () => {
    const client = new QueryClient()
    const { container } = render(
      <QueryClientProvider client={client}>
        <MetricsHeader />
      </QueryClientProvider>,
    )

    expect(screen.getByText('02:23')).toBeInTheDocument()
    expect(screen.getByText('06:30')).toBeInTheDocument()
    expect(container.querySelector('.animate-spin')).toBeNull()
  })
})
