const GUEST_CLAIM_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

let lastGeneratedCode = ''

function pickRandomIndex(max: number): number {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const buffer = new Uint32Array(1)
    globalThis.crypto.getRandomValues(buffer)
    return buffer[0] % max
  }
  return Math.floor(Math.random() * max)
}

function buildRandomCode(): string {
  let code = ''
  for (let i = 0; i < 3; i += 1) {
    code += GUEST_CLAIM_ALPHABET[pickRandomIndex(GUEST_CLAIM_ALPHABET.length)]
  }
  return code
}

export function generateGuestClaimCode(prefix = 'Guest'): string {
  let code = buildRandomCode()
  for (let attempt = 0; attempt < 8 && code === lastGeneratedCode; attempt += 1) {
    code = buildRandomCode()
  }
  lastGeneratedCode = code
  return `${prefix} #${code}`
}
