import { describe, expect, it } from 'vitest'

import { otpCodeSchema } from '../auth'

const valid = (code: string) => otpCodeSchema.isValid({ code })

describe('otpCodeSchema', () => {
  it('accepts exactly six digits, the length Neon sends', async () => {
    expect(await valid('482193')).toBe(true)
  })

  it.each(['48219', '4821930', '48219301'])('rejects %s (wrong length)', async (code) => {
    expect(await valid(code)).toBe(false)
  })

  it('rejects letters', async () => {
    expect(await valid('48a193')).toBe(false)
  })
})
