// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import esMessages from '@grana/i18n-messages/es.json'
import enMessages from '@grana/i18n-messages/en.json'
import { PasswordField } from '@/components/ui/password-field'

/**
 * THE PASSWORD EYE IS NAMED IN THE APP'S LANGUAGE (#301, finding 9).
 *
 * The web primitive defaulted to English («Show password») and the native one
 * to Spanish, so login, sign-up and the new-password screen read English to a
 * screen reader. The default now comes from the catalog.
 */

afterEach(cleanup)

describe.each([
  ['es', esMessages, 'Ver contraseña', 'Ocultar contraseña'],
  ['en', enMessages, 'Show password', 'Hide password'],
] as const)('PasswordField in %s', (locale, messages, show, hide) => {
  it('names the toggle from the catalog', () => {
    render(
      <NextIntlClientProvider locale={locale} messages={messages}>
        <PasswordField label="Contraseña" name="password" />
      </NextIntlClientProvider>,
    )
    const toggle = screen.getByRole('button', { name: show })
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-label')).toBe(hide)
  })
})
