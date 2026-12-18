## 1. Textos

- [x] 1.1 Agregar `common.discard_changes` (`title`, `body`, `discard`, `keep_editing`) en `es.json` y `en.json`, con un texto que no nombre ningún formulario. Sacar `transactions.discard_changes`, `cards.edit.discard_confirm` y `accounts.discard_confirm` cuando ya no los use nadie. Verificación: `rg` de las tres claves viejas no encuentra nada en `apps/` ni en `packages/`.

## 2. Web: piezas compartidas

- [x] 2.1 Mudar `useDiscardGuard` y `DiscardChangesDialog` a `apps/web/components/layout/`. La ventana usa los textos de `common.discard_changes`, el scrim común (`bg-scrim`) y una prop `placement` (`'panel'` por defecto, `'page'` para las páginas completas). Actualizar los dos anfitriones de movimientos y la entrada de la ventana en `apps/web/lib/__tests__/card-and-button-primitives.test.ts`. Verificación: esa prueba y `pnpm typecheck` pasan.
- [x] 2.2 Prueba de comportamiento de la protección. Verificación: cubre que sin cambios cierra directo; que con cambios pregunta; que «Seguir editando», el click en el fondo y `Esc` dejan el formulario abierto; y que «Descartar» cierra.

## 3. Web: paneles

- [x] 3.1 Tarjeta. `AddCardButton` y `EditCardDrawerProvider` envuelven su cierre con la protección y dibujan la ventana dentro del panel. `CreateCardForm` y `EditCardForm` avisan sus cambios por `onDirtyChange` y dejan `window.confirm`; en la página completa, protegen su propio «Cancelar» con `placement="page"`. Verificación: una prueba muestra que, con un nombre escrito, el click en el fondo oscuro pregunta en lugar de cerrar.
- [x] 3.2 Cuenta. Lo mismo que en 3.1 para `CreateAccountButton`, `EditAccountDrawerProvider`, `AccountsEditDrawerProvider`, `CreateAccountForm` y `EditAccountForm`. Verificación: una prueba equivalente en el alta de cuenta.
- [x] 3.3 Categorías. `CreateCategoryButton`, el panel de edición de `CategoryRow` y `CreateSubcategoryButton` usan la protección. Los tres formularios avisan `formState.isDirty` por `onDirtyChange`. Verificación: una prueba muestra que «Nueva categoría» con un nombre escrito pregunta al tocar el fondo oscuro.
- [x] 3.4 Alta de recurrencia. `CreateRecurrenceModal` compara sus campos con los valores iniciales y pregunta por la ✕, `Esc` y el fondo oscuro. Guardar cierra sin preguntar. Verificación: una prueba con un monto escrito y la ✕, y las pruebas existentes de `end-condition-web.test.tsx` siguen pasando.
- [x] 3.5 Edición de recurrencia. `RecurrenceEditDrawer` compara sus campos con la regla y pregunta. `recurrence-detail.tsx` lo remonta en cada apertura. Verificación: una prueba con el monto cambiado, y las pruebas existentes de `recurrence-edit-drawer.test.tsx` siguen pasando.

## 4. App nativa

- [x] 4.1 Crear `apps/mobile/components/layout/use-discard-guard.ts`:
  - `useScreenDiscardGuard(dirty)`, sobre `usePreventRemove` de `expo-router/react-navigation`, que devuelve `allowLeave()`;
  - `useDiscardGuard(close)`, para paneles.

  Los dos preguntan con `Alert.alert` y los textos comunes. Verificación: `pnpm typecheck:mobile` pasa.
- [x] 4.2 Formularios de cuenta, tarjeta, categoría y subcategoría (`CreateAccountForm`, `EditAccountForm`, `CreateCardForm`, `EditCardForm`, `CreateCategoryForm`, `EditCategoryForm`, `CreateSubcategoryForm`). Cada uno compara sus campos con los iniciales, usa `useScreenDiscardGuard` y llama a `allowLeave()` antes de navegar después de guardar. La pregunta propia de `app/(app)/(forms)/cards/[id]/edit.tsx` sale. Verificación: `pnpm typecheck:mobile` pasa.
- [x] 4.3 `RecurrenceForm` y `MovementForm`. Lo mismo que en 4.2; `MovementForm` usa `form.isDirty`. Verificación: `pnpm typecheck:mobile` pasa.
- [x] 4.4 Edición de recurrencia. `RecurrenceEditForm` avisa sus cambios por `onDirtyChange`, y la pantalla del detalle envuelve el cierre de su `Drawer` con `useDiscardGuard`. Verificación: `pnpm typecheck:mobile` pasa.

## 5. Chequeos automáticos

- [x] 5.1 `apps/web/lib/__tests__/discard-guard-coverage.test.ts`, con `SHORT_QUESTIONS` y el motivo de cada excepción. Verificación: la prueba pasa; falla al sacar la protección de un panel, probado una vez a mano; y falla con una excepción que sobra.
- [x] 5.2 `apps/mobile/lib/__tests__/discard-guard-coverage.test.ts`, que cubre las pantallas de `(forms)` y los paneles. Verificación: la misma que en 5.1.

## 6. Documentación y cierre

- [x] 6.1 Agregar una línea en `AGENTS.md` que apunte a `unsaved-changes`. Verificación: `pnpm check:doc-budgets` pasa.
- [x] 6.2 Correr `pnpm verify`. Verificación: termina sin errores.
