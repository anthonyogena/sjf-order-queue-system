import { describe, expect, it } from 'vitest'
import { generateGuestClaimCode } from './guestCode'

describe('generateGuestClaimCode', () => {
  it('generates Guest #XXX and Walk-In #XXX codes excluding ambiguous characters 0, O, 1, I, L', () => {
    for (let i = 0; i < 40; i += 1) {
      const guestCode = generateGuestClaimCode()
      expect(guestCode).toMatch(/^Guest #[A-HJ-NP-Z2-9]{3}$/)
      expect(guestCode.split('#')[1]).not.toMatch(/[0O1IL]/)

      const walkInCode = generateGuestClaimCode('Walk-In')
      expect(walkInCode).toMatch(/^Walk-In #[A-HJ-NP-Z2-9]{3}$/)
      expect(walkInCode.split('#')[1]).not.toMatch(/[0O1IL]/)
    }
  })

  it('produces distinct codes across back-to-back calls', () => {
    const first = generateGuestClaimCode('Guest')
    const second = generateGuestClaimCode('Guest')
    expect(second).not.toBe(first)
  })
})
