import { Link, useLocalSearchParams, useRouter } from 'expo-router'
import { OtpVerifyForm } from '../../components/auth/OtpVerifyForm'
import { MissingEmailFallback } from '../../components/auth/MissingEmailFallback'
import { AuthShell } from '../../components/layout/AuthShell'
import { Pressable, Text } from 'react-native'
import { useT } from '../../lib/locale-context'

export default function SignupVerifyScreen() {
  const router = useRouter()
  const t = useT()
  const { email } = useLocalSearchParams<{ email?: string }>()

  if (!email) {
    return (
      <MissingEmailFallback
        buttonTitle="Volver a crear cuenta"
        onPress={() => router.replace('/(auth)/signup')}
      />
    )
  }

  // The shared operation already ended the session the service opened on
  // confirming: the person signs in themselves.
  function handleVerified() {
    router.replace({
      pathname: '/(auth)/login',
      params: { message: 'account_confirmed' },
    })
  }

  return (
    <AuthShell
      title="Confirmá tu cuenta"
      subtitle={`Ingresá el código de 6 dígitos que te enviamos a ${email}.`}
    >
      <OtpVerifyForm email={email} type="signup" onVerified={handleVerified} />
      <Text className="mt-4 text-center text-sm text-text-muted">
        {t('auth.verify.not_arrived')}
      </Text>
      <Text className="mt-2 text-center text-sm text-text-muted">
        {t('auth.verify.signup_existing_account')}
      </Text>
      <Pressable className="mt-6 items-center">
        <Link href="/(auth)/login" replace className="text-sm font-medium text-primary">
          {t('auth.verify.back_to_login')}
        </Link>
      </Pressable>
    </AuthShell>
  )
}
