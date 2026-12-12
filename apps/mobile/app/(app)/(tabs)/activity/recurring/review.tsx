import { Redirect, useLocalSearchParams } from 'expo-router'
import { legacyReviewRedirectHref } from '@grana/recurrences'

// The screen's previous address. «Por revisar» now lives at `/activity/review`;
// this keeps old links working, carrying `from` so «Volver» still returns to
// where the person was. Web's twin is a `redirect()` in the same place.
export default function LegacyReviewRedirect() {
  const { from } = useLocalSearchParams<{ from?: string }>()
  return <Redirect href={legacyReviewRedirectHref(from)} />
}
