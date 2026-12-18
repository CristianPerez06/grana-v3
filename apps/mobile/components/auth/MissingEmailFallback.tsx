import { View } from 'react-native'
import { Button } from '../ui/Button'
import { AuthShell } from '../layout/AuthShell'
import { useT } from '../../lib/locale-context'

type Props = {
  /** Already-translated label of the button that restarts the flow. */
  buttonTitle: string
  onPress: () => void
}

/**
 * Fallback shared by the OTP verify screens (`signup-verify`, `recovery-verify`)
 * when they arrive without the `email` param: asks the person to restart the
 * flow so a new code can be sent.
 */
export function MissingEmailFallback({ buttonTitle, onPress }: Props) {
  const t = useT()
  return (
    <AuthShell
      title={t('auth.verify.no_email_title')}
      subtitle={t('auth.verify.no_email_body')}
    >
      <View className="mt-6">
        <Button title={buttonTitle} onPress={onPress} />
      </View>
    </AuthShell>
  )
}
