import { useState } from 'react'
import { View } from 'react-native'
import { setNewPassword } from '@grana/backend'
import { useRouter } from 'expo-router'
import { resetSchema, ValidationError } from '@grana/validation'
import { Button } from '../../components/ui/Button'
import { FormError } from '../../components/ui/FormError'
import { PasswordField } from '../../components/ui/PasswordField'
import { AuthShell } from '../../components/layout/AuthShell'
import { AUTH_INPUT_CLASS } from '../../lib/auth-class-names'
import { clients } from '../../lib/backend'
import { useT } from '../../lib/locale-context'
import { dropReset, heldReset } from '../../lib/recovery'
import { translateValidationMessage } from '../../lib/yup-locale'

type FieldErrors = Partial<Record<'password' | 'confirmPassword', string>>

export default function NewPasswordScreen() {
  const router = useRouter()
  const t = useT()
  // The code verified on the previous screen, held in memory. Without one —
  // the app was closed in between, or the screen opened directly — the screen
  // shows the «invalid or expired» card. No session is involved.
  const [reset] = useState(heldReset)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit() {
    setFieldErrors({})
    setFormError(null)
    const values = { password, confirmPassword }
    try {
      await resetSchema.validate(values, { abortEarly: false })
    } catch (err) {
      if (err instanceof ValidationError) {
        const errs: FieldErrors = {}
        for (const issue of err.inner) {
          if (issue.path && !errs[issue.path as keyof FieldErrors]) {
            errs[issue.path as keyof FieldErrors] = translateValidationMessage(
              issue.message,
            )
          }
        }
        setFieldErrors(errs)
      }
      return
    }

    if (!reset) return
    setLoading(true)
    const outcome = await setNewPassword(clients.auth, reset, { password })
    setLoading(false)
    if (!outcome.ok) {
      setFormError(t(outcome.errorKey))
      return
    }

    dropReset()
    router.replace({
      pathname: '/(auth)/login',
      params: { message: 'password_updated' },
    })
  }

  if (!reset) {
    return (
      <AuthShell
        title="Sesión inválida"
        subtitle="Esta sesión de recuperación es inválida o ya expiró. Pedí un código nuevo."
      >
        <View className="mt-6">
          <Button
            title="Pedir un código nuevo"
            onPress={() => router.replace('/(auth)/forgot-password')}
          />
        </View>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Nueva contraseña"
      subtitle="Elegí una contraseña nueva para tu cuenta."
    >
      <PasswordField
        label="Nueva contraseña"
        value={password}
        onChangeText={setPassword}
        placeholder="••••••••"
        autoComplete="new-password"
        error={fieldErrors.password}
        className={AUTH_INPUT_CLASS}
      />

      <PasswordField
        label="Confirmar contraseña"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        placeholder="••••••••"
        autoComplete="new-password"
        error={fieldErrors.confirmPassword}
        className={AUTH_INPUT_CLASS}
      />

      <FormError message={formError} />

      <View className="mt-4">
        <Button title="Guardar contraseña" onPress={handleSubmit} loading={loading} />
      </View>
    </AuthShell>
  )
}
