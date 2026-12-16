import { redirect } from 'next/navigation'
import { legacyReviewRedirectHref } from '@grana/recurrences'

type Props = {
  searchParams: Promise<{ from?: string }>
}

/**
 * The screen's previous address. «Por revisar» now lives at `/activity/review`;
 * this keeps old links working, carrying `from` so «Volver» still returns to
 * where the person was.
 */
const LegacyReviewPage = async ({ searchParams }: Props) => {
  const { from } = await searchParams
  redirect(legacyReviewRedirectHref(from))
}

export default LegacyReviewPage
