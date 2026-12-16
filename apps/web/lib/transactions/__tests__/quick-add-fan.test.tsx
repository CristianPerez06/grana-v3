// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

/**
 * The tab bar's «+» and its fan (spec `movement-form`, «El alta rápida vive en
 * el «+» central de la barra inferior y abre un abanico»). What this pins is
 * the wiring: the «+» opens the fan and not the form, Escribir opens the form,
 * Dictar never does anything, Foto hands over the picked image, and the scrim,
 * the «×» and Escape close it without opening anything.
 */

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}))

const { QuickAddFan } = await import('../components/quick-add-fan')

afterEach(cleanup)

const setup = (props: { photoEnabled?: boolean; disabled?: boolean } = {}) => {
  const onWrite = vi.fn()
  const onPhoto = vi.fn()
  render(
    <QuickAddFan
      onWrite={onWrite}
      onPhoto={onPhoto}
      photoEnabled={props.photoEnabled ?? true}
      disabled={props.disabled}
    />,
  )
  const plus = () => screen.getByRole('button', { name: /nav\.quick_add\.(open|close)/ })
  const isOpen = () => plus().getAttribute('aria-expanded') === 'true'
  return { onWrite, onPhoto, plus, isOpen }
}

describe('QuickAddFan', () => {
  it('the «+» opens the fan, not the form', () => {
    const { plus, isOpen, onWrite, onPhoto } = setup()
    expect(isOpen()).toBe(false)
    fireEvent.click(plus())
    expect(isOpen()).toBe(true)
    expect(plus().getAttribute('aria-label')).toBe('nav.quick_add.close')
    expect(onWrite).not.toHaveBeenCalled()
    expect(onPhoto).not.toHaveBeenCalled()
  })

  it('Escribir closes the fan and opens the form', () => {
    const { plus, isOpen, onWrite } = setup()
    fireEvent.click(plus())
    fireEvent.click(screen.getByRole('button', { name: 'nav.quick_add.write' }))
    expect(onWrite).toHaveBeenCalledTimes(1)
    expect(isOpen()).toBe(false)
  })

  it('Dictar is disabled and does nothing: the fan stays open', () => {
    const { plus, isOpen, onWrite, onPhoto } = setup()
    fireEvent.click(plus())
    const dictate = screen.getByRole('button', { name: 'nav.quick_add.dictate' })
    expect((dictate as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(dictate)
    expect(isOpen()).toBe(true)
    expect(onWrite).not.toHaveBeenCalled()
    expect(onPhoto).not.toHaveBeenCalled()
  })

  it('Foto hands over the picked image and closes; cancelling the picker opens nothing', () => {
    const { plus, isOpen, onPhoto } = setup()
    fireEvent.click(plus())
    const input = screen.getByTestId('quick-add-photo-input') as HTMLInputElement

    fireEvent.change(input, { target: { files: [] } })
    expect(onPhoto).not.toHaveBeenCalled()
    expect(isOpen()).toBe(true)

    const file = new File(['x'], 'ticket.jpg', { type: 'image/jpeg' })
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    fireEvent.change(input)
    expect(onPhoto).toHaveBeenCalledWith(file)
    expect(isOpen()).toBe(false)
  })

  it('without the reading service, Foto is disabled like Dictar', () => {
    const { plus } = setup({ photoEnabled: false })
    fireEvent.click(plus())
    const photo = screen.getByRole('button', { name: 'nav.quick_add.photo' })
    expect((photo as HTMLButtonElement).disabled).toBe(true)
    expect(screen.queryByTestId('quick-add-photo-input')).toBeNull()
  })

  it('the scrim, the «×» and Escape close it without opening anything', () => {
    const { plus, isOpen, onWrite, onPhoto } = setup()

    fireEvent.click(plus())
    fireEvent.click(screen.getByTestId('quick-add-scrim'))
    expect(isOpen()).toBe(false)

    fireEvent.click(plus())
    fireEvent.click(plus())
    expect(isOpen()).toBe(false)

    fireEvent.click(plus())
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(isOpen()).toBe(false)

    expect(onWrite).not.toHaveBeenCalled()
    expect(onPhoto).not.toHaveBeenCalled()
  })

  it('while the form cannot open yet, the «+» is there but disabled', () => {
    const { plus } = setup({ disabled: true })
    expect((plus() as HTMLButtonElement).disabled).toBe(true)
  })
})
