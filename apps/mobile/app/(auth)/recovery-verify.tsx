import { Link, useLocalSearchParams, useRouter } from 'expo-router'
import { Pressable, Text } from 'react-native'
import { OtpVerifyForm } from '../../components/auth/OtpVerifyForm'
import { MissingEmailFallback } from '../../components/auth/MissingEmailFallback'
import { AuthShell } from '../../components/layout/AuthShell'
import { useT } from '../../lib/locale-context'

export default function RecoveryVerifyScreen() {
  const router = useRouter()
  const t = useT()
  const { email } = useLocalSearchParams<{ email?: string }>()

  if (!email) {
    return (
      <MissingEmailFallback
        buttonTitle={t('auth.verify.no_email_back_recovery')}
        onPress={() => router.replace('/(auth)/forgot-password')}
      />
    )
  }

  function handleVerified() {
    router.replace('/(auth)/new-password')
  }

  return (
    <AuthShell
      title={t('auth.verify.recovery_title')}
      subtitle={t('auth.verify.recovery_description', { email })}
    >
      <OtpVerifyForm email={email} type="recovery" onVerified={handleVerified} />
      <Text className="mt-4 text-center text-sm text-text-muted">
        {t('auth.verify.not_arrived')}
      </Text>
      <Pressable className="mt-6 items-center">
        <Link href="/(auth)/login" replace className="text-sm font-medium text-primary">
          {t('auth.verify.back_to_login')}
        </Link>
      </Pressable>
    </AuthShell>
  )
}
