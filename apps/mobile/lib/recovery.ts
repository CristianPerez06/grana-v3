import type { VerifiedReset } from '@grana/backend'

/**
 * The reset in progress: the address and the code verified on the code screen,
 * held for the new-password screen. In memory only (spec `auth`): never in a
 * route parameter, and gone if the app is closed — then the person asks for a
 * new code, which is what the spec wants after abandoning.
 */
let held: VerifiedReset | null = null

export const holdReset = (reset: VerifiedReset) => {
  held = reset
}
export const heldReset = (): VerifiedReset | null => held
export const dropReset = () => {
  held = null
}
