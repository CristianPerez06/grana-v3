// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useCallback, useEffect, useState } from 'react'

/**
 * The discard guard every create/edit panel uses (spec `unsaved-changes`).
 *
 * The host below stands in for any panel: every close path of a real one — the
 * form's ✕ and «Cancelar», the scrim, Esc — reaches the same `requestClose`, so
 * one button exercises them all. What is pinned here is the decision: close
 * straight away when nothing changed, ask when something did, and make
 * «Seguir editando» the answer to anything that is not an explicit «Descartar».
 * A second button stands in for a shortcut that leaves the panel for another
 * screen («Agregar nueva cuenta»): it must not move until the answer is in.
 */

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}))

const { useDiscardGuard } = await import('@/components/layout/use-discard-guard')
const { DiscardChangesDialog } = await import('@/components/layout/discard-changes-dialog')

const onClosed = vi.fn()
const onLeft = vi.fn()

const Host = () => {
  const [open, setOpen] = useState(true)
  const [name, setName] = useState('')
  const close = useCallback(() => {
    setOpen(false)
    onClosed()
  }, [])
  const guard = useDiscardGuard(close)
  const { setDirty } = guard
  useEffect(() => setDirty(name !== ''), [name, setDirty])

  if (!open) return <p>closed</p>
  return (
    <div>
      <input aria-label="name" value={name} onChange={(e) => setName(e.target.value)} />
      <button type="button" onClick={guard.requestClose}>
        close
      </button>
      <button type="button" onClick={() => guard.requestLeave(onLeft)}>
        leave
      </button>
      <DiscardChangesDialog
        open={guard.asking}
        onDiscard={guard.discard}
        onKeepEditing={guard.keepEditing}
      />
    </div>
  )
}

const type = (value: string) =>
  fireEvent.change(screen.getByLabelText('name'), { target: { value } })
const requestClose = () => fireEvent.click(screen.getByText('close'))
const leave = () => fireEvent.click(screen.getByText('leave'))
/** The panel closes first and the new screen comes after, never the reverse. */
const closedBeforeLeaving = () =>
  onClosed.mock.invocationCallOrder[0] < onLeft.mock.invocationCallOrder[0]
const dialog = () => screen.queryByRole('alertdialog')

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  onClosed.mockReset()
  onLeft.mockReset()
})
afterEach(cleanup)

describe('useDiscardGuard + DiscardChangesDialog', () => {
  it('closes straight away when nothing changed', () => {
    render(<Host />)
    requestClose()
    expect(dialog()).toBeNull()
    expect(screen.getByText('closed')).toBeTruthy()
    expect(onClosed).toHaveBeenCalledTimes(1)
  })

  it('asks before closing when something changed, and stays open', () => {
    render(<Host />)
    type('Visa')
    requestClose()
    expect(dialog()).not.toBeNull()
    expect(screen.getByText('common.discard_changes.title')).toBeTruthy()
    expect(onClosed).not.toHaveBeenCalled()
    expect((screen.getByLabelText('name') as HTMLInputElement).value).toBe('Visa')
  })

  it('does not count a value put back as a change', () => {
    render(<Host />)
    type('Visa')
    type('')
    requestClose()
    expect(dialog()).toBeNull()
    expect(onClosed).toHaveBeenCalledTimes(1)
  })

  it('«Seguir editando» keeps the form open with what was typed', () => {
    render(<Host />)
    type('Visa')
    requestClose()
    fireEvent.click(screen.getByText('common.discard_changes.keep_editing'))
    expect(dialog()).toBeNull()
    expect(onClosed).not.toHaveBeenCalled()
    expect((screen.getByLabelText('name') as HTMLInputElement).value).toBe('Visa')
  })

  it('a click on its backdrop is «Seguir editando», not «Descartar»', () => {
    render(<Host />)
    type('Visa')
    requestClose()
    fireEvent.click(dialog()!.parentElement!)
    expect(dialog()).toBeNull()
    expect(onClosed).not.toHaveBeenCalled()
  })

  it('Esc is «Seguir editando» too, and does not reach the panel behind', () => {
    render(<Host />)
    type('Visa')
    requestClose()
    const outer = vi.fn()
    document.addEventListener('keydown', outer)
    fireEvent.keyDown(screen.getByText('common.discard_changes.keep_editing'), { key: 'Escape' })
    document.removeEventListener('keydown', outer)
    expect(dialog()).toBeNull()
    expect(onClosed).not.toHaveBeenCalled()
    expect(outer).not.toHaveBeenCalled()
  })

  it('«Descartar» closes and loses the changes', () => {
    render(<Host />)
    type('Visa')
    requestClose()
    fireEvent.click(screen.getByText('common.discard_changes.discard'))
    expect(screen.getByText('closed')).toBeTruthy()
    expect(onClosed).toHaveBeenCalledTimes(1)
  })
})

describe('a shortcut that leaves the panel for another screen', () => {
  it('leaves straight away when nothing changed', () => {
    render(<Host />)
    leave()
    expect(dialog()).toBeNull()
    expect(onClosed).toHaveBeenCalledTimes(1)
    expect(onLeft).toHaveBeenCalledTimes(1)
    expect(closedBeforeLeaving()).toBe(true)
  })

  it('with changes, asks and does not move until the answer is in', () => {
    render(<Host />)
    type('Visa')
    leave()
    expect(dialog()).not.toBeNull()
    expect(onClosed).not.toHaveBeenCalled()
    expect(onLeft).not.toHaveBeenCalled()
  })

  it('«Descartar» closes the panel, then goes where the shortcut pointed', () => {
    render(<Host />)
    type('Visa')
    leave()
    fireEvent.click(screen.getByText('common.discard_changes.discard'))
    expect(onClosed).toHaveBeenCalledTimes(1)
    expect(onLeft).toHaveBeenCalledTimes(1)
    expect(closedBeforeLeaving()).toBe(true)
  })

  it('«Seguir editando» stays put, and a later close does not go there either', () => {
    render(<Host />)
    type('Visa')
    leave()
    fireEvent.click(screen.getByText('common.discard_changes.keep_editing'))
    expect(dialog()).toBeNull()
    expect(onLeft).not.toHaveBeenCalled()
    expect((screen.getByLabelText('name') as HTMLInputElement).value).toBe('Visa')

    requestClose()
    fireEvent.click(screen.getByText('common.discard_changes.discard'))
    expect(onClosed).toHaveBeenCalledTimes(1)
    expect(onLeft).not.toHaveBeenCalled()
  })
})
