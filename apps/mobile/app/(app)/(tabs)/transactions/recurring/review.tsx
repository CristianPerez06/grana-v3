import { useLocalSearchParams, useRouter } from 'expo-router'
import { reviewBackHref } from '@grana/recurrences'
import { FormScreen } from '../../../../../components/layout/FormScreen'
import { PendingRecurrencesList } from '../../../../../components/recurrences/PendingRecurrencesList'
import { useT } from '../../../../../lib/locale-context'

// «Vencimientos por revisar» (`/transactions/recurring/review`), same route as
// web. `FormScreen` because a row's «Ya lo tengo cargado» opens a sheet and the
// list grows long: the scroller has to be the keyboard-aware one.
//
// «Volver» returns to the surface whose alert brought the user here.
//
// The dashboard is the odd one out: this route lives in the Movimientos stack,
// so its alert pushes the screen into ANOTHER tab's stack. Going back across
// tabs (`router.back()`) leaves the screen on top of that stack, and the next
// tap on Movimientos opens it again instead of the feed. So from the dashboard
// the screen first takes itself out of the Movimientos stack — popping it, or
// replacing it with the feed when nothing is under it — and only then switches
// tab. Hub and Movimientos share this stack, so popping is already right.
// With no history (a deep link), `from` decides, and the hub is the fallback.
export default function ReviewPendingScreen() {
  const t = useT()
  const router = useRouter()
  const { from } = useLocalSearchParams<{ from?: string }>()
  const backHref = reviewBackHref(from)
  const onBack = () => {
    if (from === 'dashboard') {
      if (router.canDismiss()) router.dismiss()
      else router.replace('/transactions')
      router.navigate(backHref)
      return
    }
    if (router.canGoBack()) router.back()
    else router.push(backHref)
  }

  return (
    <FormScreen
      title={t('recurrences.pending.title')}
      description={t('recurrences.pending.subtitle')}
      backLink={{ href: backHref, label: t('recurrences.pending.back') }}
      onBackPress={onBack}
    >
      <PendingRecurrencesList onBack={onBack} />
    </FormScreen>
  )
}
