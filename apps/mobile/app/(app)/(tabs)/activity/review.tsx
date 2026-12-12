import { useLocalSearchParams, useRouter } from 'expo-router'
import { reviewBackHref } from '@grana/recurrences'
import { FormScreen } from '../../../../components/layout/FormScreen'
import { ReviewInboxScreen } from '../../../../components/recurrences/ReviewInboxScreen'
import { useT } from '../../../../lib/locale-context'

// «Por revisar» (`/activity/review`), same route as web. `FormScreen` because
// the reimbursement rows carry inputs and a vencimiento's «Ya lo tengo cargado»
// opens a sheet: the scroller has to be the keyboard-aware one.
//
// «Volver» returns to the header whose button brought the user here.
//
// The dashboard is the odd one out: this route lives in the Actividad stack, so
// its button pushes the screen into ANOTHER tab's stack. Going back across tabs
// (`router.back()`) leaves the screen on top of that stack, and the next tap on
// Actividad opens it again instead of the feed. So from the dashboard the screen
// first takes itself out of the Actividad stack — popping it, or replacing it
// with the feed when nothing is under it — and only then switches tab. Hub and
// Actividad share this stack, so popping is already right. With no history (a
// deep link), `from` decides, and Actividad is the fallback.
export default function ReviewScreen() {
  const t = useT()
  const router = useRouter()
  const { from } = useLocalSearchParams<{ from?: string }>()
  const backHref = reviewBackHref(from)
  const onBack = () => {
    if (from === 'dashboard') {
      if (router.canDismiss()) router.dismiss()
      else router.replace('/activity')
      router.navigate(backHref)
      return
    }
    if (router.canGoBack()) router.back()
    else router.push(backHref)
  }

  return (
    <FormScreen
      title={t('recurrences.review_inbox.title')}
      description={t('recurrences.review_inbox.subtitle')}
      backLink={{ href: backHref, label: t('recurrences.review_inbox.back') }}
      onBackPress={onBack}
    >
      <ReviewInboxScreen onBack={onBack} />
    </FormScreen>
  )
}
