import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Link, useRouter } from 'expo-router'
import { forgotSchema, ValidationError } from '@grana/validation'
import { Button } from '../../components/ui/Button'
import { FormError } from '../../components/ui/FormError'
import { FormField } from '../../components/ui/FormField'
import { AuthShell } from '../../components/layout/AuthShell'
import { AUTH_INPUT_CLASS } from '../../lib/auth-class-names'
import { requestPasswordReset } from '@grana/backend'
import { clients } from '../../lib/backend'
import { useT } from '../../lib/locale-context'
import { translateValidationMessage } from '../../lib/yup-locale'

export default function ForgotPasswordScreen() {
  const router = useRouter()
  const t = useT()
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | undefined>()
  const [formError, setFormError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit() {
    setEmailError(undefined)
    setFormError(null)
    try {
      await forgotSchema.validate({ email })
    } catch (err) {
      if (err instanceof ValidationError) {
        setEmailError(translateValidationMessage(err.message))
      }
      return
    }

    setLoading(true)
    const outcome = await requestPasswordReset(clients.auth, { email })
    setLoading(false)

    if (!outcome.ok) {
      setFormError(t(outcome.errorKey))
      return
    }

    router.replace({
      pathname: '/(auth)/recovery-verify',
      params: { email },
    })
  }

  return (
    <AuthShell
      title="Recuperar contraseña"
      subtitle="Te enviaremos un código a tu email."
    >
      <FormField
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="tu@email.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        error={emailError}
        className={AUTH_INPUT_CLASS}
      />

      <FormError message={formError} />

      <View className="mt-4">
        <Button title="Enviar código" onPress={handleSubmit} loading={loading} />
      </View>

      <Pressable className="mt-6 items-center">
        <Link href="/(auth)/login" className="text-sm font-medium text-primary">
          Volver a iniciar sesión
        </Link>
      </Pressable>
    </AuthShell>
  )
}
