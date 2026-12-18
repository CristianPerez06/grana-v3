// Token values for the places NativeWind classes cannot reach: React Native
// `color` props and inline `style` values. They are READ from
// `@grana/ui-tokens`, which its codegen builds from the same `theme.css` the
// web uses — never typed here by hand. A hand copy was the "mirror … keep in
// sync" pattern the repo forbids: a token that changed in `theme.css` left the
// native app on the old value (#301, finding 15).
//
// The names stay camelCase so the call sites read as before; `ColorName` makes a
// misspelled token fail the type check.

import { colors as tokens, type ColorName } from '@grana/ui-tokens/tokens'
import type { AccountColorKey } from '@grana/ui-contracts'

/** The light-mode value of a token: the app is light-only (`app.json`). */
const token = (name: ColorName): string => tokens[name].DEFAULT

export const colors = {
  navy: token('navy'),
  // `--navy-muted`: secondary text on the navy band.
  navyMuted: token('navy-muted'),
  // `--mint`: the emerald tuned for dark surfaces (`--emerald` does not reach AA
  // against `--navy`).
  mint: token('mint'),
  positive: token('positive'),
  emeraldDeep: token('emerald-deep'),
  error: token('error'),
  slate: token('slate'),
  plum: token('plum'),
  terracotta: token('terracotta'),
  warning: token('warning'),
  warningDeep: token('warning-deep'),
  text: token('text'),
  textMuted: token('text-muted'),
  textSoft: token('text-soft'),
  card: token('card'),
  border: token('border'),
  borderSoft: token('border-soft'),
  white: token('white'),
}

// Category palette: positional fallback for donut slices whose category has no
// DB colour, in the same order as the web donut's fallback.
export const catPalette = [
  token('cat-1'),
  token('cat-3'),
  token('cat-6'),
  token('cat-5'),
  token('cat-7'),
  token('cat-4'),
  token('cat-2'),
]

// Account avatar palette, used inline by `AccountAvatar` (RN cannot read CSS
// variables).
export const accountColors: Record<AccountColorKey, string> = {
  slate: token('account-slate'),
  indigo: token('account-indigo'),
  violet: token('account-violet'),
  plum: token('account-plum'),
  magenta: token('account-magenta'),
  teal: token('account-teal'),
  cyan: token('account-cyan'),
  clay: token('account-clay'),
}
