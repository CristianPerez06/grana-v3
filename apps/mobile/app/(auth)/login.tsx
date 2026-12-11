import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Link, useLocalSearchParams, useRouter } from 'expo-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { FormError } from '../../components/ui/FormError'
import { FormField } from '../../components/ui/FormField'
import { PasswordField } from '../../components/ui/PasswordField'
import { AuthShell } from '../../components/layout/AuthShell'
import { AUTH_INPUT_CLASS } from '../../lib/auth-class-names'
import { EMAIL_NOT_VERIFIED, resendSignupCode, signIn } from '@grana/backend'
import { clients } from '../../lib/backend'
import { useT } from '../../lib/locale-context'

const MESSAGE_COPY: Record<string, string> = {
  account_confirmed: 'Tu cuenta fue confirmada. Ingresá con tu email y contraseña.',
  password_updated: 'Tu contraseña fue cambiada. Iniciá sesión con la nueva.',
}

export default function LoginScreen() {
  const router = useRouter()
  const t = useT()
  const { message } = useLocalSearchParams<{ message?: string }>()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [unconfirmed, setUnconfirmed] = useState(false)
  const [resending, setResending] = useState(false)
  const [notice, setNotice] = useState<string | null>(
    message ? (MESSAGE_COPY[message] ?? null) : null,
  )

  useEffect(() => {
    if (message) {
      router.setParams({ message: undefined })
    }
  }, [message, router])

  async function handleLogin() {
    if (!email || !password) {
      setError('Por favor completá el email y la contraseña.')
      return
    }
    setError(null)
    setNotice(null)
    setUnconfirmed(false)
    setLoading(true)
    // Also runs the first-sign-in bootstrap (profile and Billetera). On
    // success the root layout hears the new account and routes from there.
    const outcome = await signIn(clients, { email, password })
    setLoading(false)
    if (!outcome.ok) {
      if (outcome.code === EMAIL_NOT_VERIFIED) {
        setUnconfirmed(true)
        setError(t('auth.errors.email_not_confirmed_with_resend'))
        return
      }
      setError(t(outcome.errorKey))
    }
  }

  async function handleResend() {
    if (!email) return
    setResending(true)
    // Best-effort: on a rate limit the verify screen's cooldown takes over.
    await resendSignupCode(clients.auth, { email })
    setResending(false)
    router.push({
      pathname: '/(auth)/signup-verify',
      params: { email },
    })
  }

  return (
    <AuthShell
      title="Bienvenido"
      subtitle="Ingresá con tu email y contraseña."
    >
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <FormField
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="tu@email.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        className={AUTH_INPUT_CLASS}
      />

      <PasswordField
        label="Contraseña"
        value={password}
        onChangeText={setPassword}
        placeholder="••••••••"
        autoComplete="password"
        className={AUTH_INPUT_CLASS}
      />

      <FormError message={error} />
      {unconfirmed ? (
        <Pressable
          onPress={handleResend}
          disabled={resending}
          className="mt-2 items-start"
        >
          <Text className="text-sm font-medium text-primary">
            {resending ? 'Reenviando…' : 'Reenviar código de confirmación'}
          </Text>
        </Pressable>
      ) : null}

      <View className="mt-4">
        <Button title="Iniciar sesión" onPress={handleLogin} loading={loading} />
      </View>

      <View className="mt-6 items-center gap-2">
        <Link
          href="/(auth)/forgot-password"
          className="text-sm font-medium text-primary"
        >
          ¿Olvidaste tu contraseña?
        </Link>
        <Link
          href="/(auth)/signup"
          className="text-sm font-medium text-primary"
        >
          ¿No tenés cuenta? Registrate
        </Link>
      </View>
    </AuthShell>
  )
}
