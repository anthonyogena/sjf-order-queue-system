import { describe, expect, it } from 'vitest'
import { formatDuration } from './formatters'

describe('formatDuration', () => {
  it('formats durations under one hour as MM:SS', () => {
    expect(formatDuration(0)).toBe('00:00')
    expect(formatDuration(180)).toBe('03:00')
    expect(formatDuration(860)).toBe('14:20')
    expect(formatDuration(3599)).toBe('59:59')
  })

  it('formats durations from one hour up to one day as Hh MMm', () => {
    expect(formatDuration(3600)).toBe('1h 00m')
    expect(formatDuration(8100)).toBe('2h 15m')
    expect(formatDuration(38520)).toBe('10h 42m')
    expect(formatDuration(86399)).toBe('23h 59m')
  })

  it('formats multi-day durations as Dd Hh MMm', () => {
    expect(formatDuration(86400)).toBe('1d 0h 00m')
    expect(formatDuration(470520)).toBe('5d 10h 42m')
  })

  it('guards against invalid or negative input', () => {
    expect(formatDuration(Number.NaN)).toBe('00:00')
    expect(formatDuration(Number.POSITIVE_INFINITY)).toBe('00:00')
    expect(formatDuration(-90)).toBe('00:00')
  })
})
