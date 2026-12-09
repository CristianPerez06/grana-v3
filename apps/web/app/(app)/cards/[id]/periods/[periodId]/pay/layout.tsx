type Props = {
  children: React.ReactNode
}

// The rich header (card mark + statement context) is rendered in page.tsx, which
// has the card + period data. This layout only owns the centered form column —
// `max-w-3xl` so the stamp's row (label, suggestions, amount) fits on one line.
const PayPeriodLayout = ({ children }: Props) => {
  return <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">{children}</div>
}

export default PayPeriodLayout
