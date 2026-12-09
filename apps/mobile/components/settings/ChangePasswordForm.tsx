import { useState } from 'react'
import { Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { CheckCircle2 } from 'lucide-react-native'
import { changePasswordSchema, ValidationError } from '@grana/validation'
import { Button } from '../ui/Button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '../ui/Card'
import { FormError } from '../ui/FormError'
import { PasswordField } from '../ui/PasswordField'
import { AUTH_INPUT_CLASS } from '../../lib/auth-class-names'
import { colors } from '../../lib/colors'
import { changePassword } from '@grana/backend'
import { clients } from '../../lib/backend'
import { useT } from '../../lib/locale-context'
import { translateValidationMessage } from '../../lib/yup-locale'

type Field = 'currentPassword' | 'password' | 'confirmPassword'
type FieldErrors = Partial<Record<Field, string>>

export function ChangePasswordForm() {
  const t = useT()
  const router = useRouter()

  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  // False while the form is live; once true, the form unmounts and the success
  // card takes its place.
  const [changed, setChanged] = useState(false)

  async function handleSubmit() {
    setFieldErrors({})
    setFormError(null)

    try {
      await changePasswordSchema.validate(
        { currentPassword, password, confirmPassword },
        { abortEarly: false },
      )
    } catch (err) {
      if (err instanceof ValidationError) {
        const errs: FieldErrors = {}
        for (const issue of err.inner) {
          if (issue.path && !errs[issue.path as Field]) {
            errs[issue.path as Field] = translateValidationMessage(issue.message)
          }
        }
        setFieldErrors(errs)
      }
      return
    }

    setLoading(true)

    // One request: the service checks the current password, changes it and
    // ends every other session. This one stays; nothing opens a second one.
    const outcome = await changePassword(clients.auth, { currentPassword, password })
    setLoading(false)
    if (outcome.ok) {
      setChanged(true)
      return
    }
    if ('currentIncorrect' in outcome) {
      // Not the shared error mapper: its copy names the email ("Email o
      // contraseña incorrectos"), right for the login screen and misleading
      // here — the only thing to fix is this field.
      setFieldErrors({
        currentPassword: t('settings.security.change_password.errors.current_incorrect'),
      })
      return
    }
    setFormError(t(outcome.errorKey))
  }

  if (changed) {
    return (
      <Card>
        <CardHeader className="flex-row items-center gap-3">
          <CheckCircle2 size={22} strokeWidth={2} color={colors.positive} />
          <CardTitle>{t('settings.security.change_password.success_title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Text className="text-sm text-text-muted">
            {t('settings.security.change_password.success_body')}
          </Text>
        </CardContent>
        <CardFooter>
          <Button
            variant="secondary"
            title={t('settings.security.change_password.back_cta')}
            onPress={() => router.replace('/(app)/settings')}
          />
        </CardFooter>
      </Card>
    )
  }

  return (
    <View className="flex-col gap-4">
      <PasswordField
        label={t('settings.security.change_password.current_label')}
        value={currentPassword}
        onChangeText={setCurrentPassword}
        placeholder="••••••••"
        autoComplete="current-password"
        toggleLabelShow={t('settings.security.change_password.toggle_show')}
        toggleLabelHide={t('settings.security.change_password.toggle_hide')}
        error={fieldErrors.currentPassword}
        className={AUTH_INPUT_CLASS}
      />

      <PasswordField
        label={t('settings.security.change_password.new_label')}
        value={password}
        onChangeText={setPassword}
        placeholder="••••••••"
        autoComplete="new-password"
        toggleLabelShow={t('settings.security.change_password.toggle_show')}
        toggleLabelHide={t('settings.security.change_password.toggle_hide')}
        error={fieldErrors.password}
        className={AUTH_INPUT_CLASS}
      />

      <PasswordField
        label={t('settings.security.change_password.confirm_label')}
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        placeholder="••••••••"
        autoComplete="new-password"
        toggleLabelShow={t('settings.security.change_password.toggle_show')}
        toggleLabelHide={t('settings.security.change_password.toggle_hide')}
        error={fieldErrors.confirmPassword}
        className={AUTH_INPUT_CLASS}
      />

      <FormError message={formError} />

      <View className="mt-2">
        <Button
          title={t('settings.security.change_password.submit')}
          onPress={handleSubmit}
          loading={loading}
        />
      </View>
    </View>
  )
}
