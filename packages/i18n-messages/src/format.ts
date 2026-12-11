// Round half away from zero to `digits` decimals before Intl sees the number.
// Intl's own rounding is engine-dependent: V8 (web, Node) rounds half away
// from zero, but Hermes on iOS delegates to the platform formatter, which
// rounds half to even — so 15996.5 printed «$ 15.997» on web and «$ 15.996»
// on the phone. Pre-rounding leaves Intl nothing to round. The exponent
// notation avoids binary float error (1.005 * 100 = 100.49999…).
// Shifting the exponent of the number's own string keeps tiny values that
// print as «1e-7» working too.
const shift = (n: number, by: number): number => {
  const [mantissa, exp = '0'] = String(n).split('e')
  return Number(`${mantissa}e${Number(exp) + by}`)
}
const roundHalfAway = (amount: number, digits: number): number => {
  if (!Number.isFinite(amount)) return amount
  const rounded = shift(Math.round(shift(Math.abs(amount), digits)), -digits)
  return amount < 0 ? -rounded : rounded
}

export const formatARS = (amount: number, showCents = false) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(roundHalfAway(amount, showCents ? 2 : 0))

export const formatUSD = (amount: number, showCents = true) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(roundHalfAway(amount, showCents ? 2 : 0))
